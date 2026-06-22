import puppeteer, { type Browser } from "puppeteer";
import { GoogleGenerativeAI } from "@google/generative-ai";
import crypto from "crypto";
import type { Posting } from "./types";
import { getServiceClient } from "./supabase";
import { detectPlatform } from "./platforms/detect";
import { fetchOracle } from "./platforms/oracle";
import { fetchGoldman } from "./platforms/goldman";
import { fetchAshby } from "./platforms/ashby";
import { fetchGreenhouse } from "./platforms/greenhouse";
import { fetchLever } from "./platforms/lever";
import { fetchWorkday } from "./platforms/workday";
import { logStatus } from "./syncStatus";

// ─── Browser singleton (only used for Gemini fallback) ───
let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserInstance && browserInstance.connected) return browserInstance;
  browserInstance = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--single-process",
    ],
  });
  return browserInstance;
}

export async function closeBrowser(): Promise<void> {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}

export interface ScrapeSettings {
  preferred_regions: string[];
  date_posted: string;
  seniority: string[];
}

const DEFAULT_SETTINGS: ScrapeSettings = {
  preferred_regions: [],
  date_posted: "any",
  seniority: [],
};

// ─── Gemini helper ───
function getModel() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");
  const genAI = new GoogleGenerativeAI(apiKey);
  // gemini-2.5-flash-lite: 1000 req/day free — use this to avoid rate limits
  return genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });
}

async function generateContentWithRetry(prompt: string, maxRetries = 3) {
  const model = getModel();
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      });
    } catch (err: any) {
      if (err.status === 429 && i < maxRetries - 1) {
        let delayMs = 20000 * (i + 1);
        try {
          const details = err.errorDetails || [];
          const retryInfo = details.find((d: any) => d.retryDelay);
          if (retryInfo) {
            const sec = parseInt(retryInfo.retryDelay.replace("s", ""));
            if (!isNaN(sec)) delayMs = (sec + 2) * 1000;
          }
        } catch (_) {}
        console.log(`[scraper] Rate limited. Retrying in ${Math.round(delayMs / 1000)}s...`);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw new Error("Max retries exceeded");
}

// ─── Hash helper for cache ───
function hashContent(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

// ─── Main entrypoint ───
export async function scrapeJobs(
  url: string,
  settings: ScrapeSettings = DEFAULT_SETTINGS
): Promise<Posting[]> {
  const platform = detectPlatform(url);
  console.log(`[scraper] ${url.slice(0, 60)}... → platform: ${platform}`);

  // ── Try the platform-specific API first ──
  if (platform !== "unknown") {
    try {
      logStatus(`Fetching ${platform.toUpperCase()} API for ${new URL(url).hostname}...`);
      const jobs = await fetchByPlatform(platform, url);
      console.log(`[scraper] API fetch returned ${jobs.length} job(s)`);
      logStatus(`${platform.toUpperCase()} API → ${jobs.length} job(s) found`);
      return filterByRegion(jobs, settings.preferred_regions);
    } catch (err) {
      console.warn(`[scraper] Platform API failed (${platform}), falling back to Gemini:`, (err as Error).message);
      logStatus(`${platform.toUpperCase()} API failed — falling back to Gemini browser scrape`);
    }
  }

  // ── Gemini browser fallback for unknown/failed platforms ──
  return geminiScrape(url, settings);
}

async function fetchByPlatform(platform: string, url: string): Promise<Posting[]> {
  switch (platform) {
    case "oracle":     return fetchOracle(url);
    case "goldman":    return fetchGoldman(url);
    case "ashby":      return fetchAshby(url);
    case "greenhouse": return fetchGreenhouse(url);
    case "lever":      return fetchLever(url);
    case "workday":    return fetchWorkday(url);
    default: throw new Error(`No API handler for platform: ${platform}`);
  }
}

function filterByRegion(jobs: Posting[], regions: string[]): Posting[] {
  if (!regions.length) return jobs;
  const lower = regions.map((r) => r.toLowerCase());
  return jobs.filter((j) => {
    const loc = j.location.toLowerCase();
    // Always include if location is empty (sometimes not set in API responses)
    if (!loc) return true;
    return lower.some((r) => loc.includes(r));
  });
}

// ─── Gemini browser fallback ───
async function geminiScrape(url: string, settings: ScrapeSettings): Promise<Posting[]> {
  const supabase = getServiceClient();
  const hashKey = `content_hash_${Buffer.from(url).toString("base64")}`;
  const cacheKey = `postings_cache_${Buffer.from(url).toString("base64")}`;

  const browser = await getBrowser();
  const page = await browser.newPage();

  try {
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
    await page.setViewport({ width: 1280, height: 900 });

    logStatus(`Gemini: launching browser → ${new URL(url).hostname}`);
    console.log(`[scraper] Gemini fallback: navigating to ${url}`);
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });

    await Promise.race([
      page.waitForSelector('a[href*="/job"]', { timeout: 8000 }),
      page.waitForSelector('[class*="job"]', { timeout: 8000 }),
      new Promise((r) => setTimeout(r, 8000)),
    ]).catch(() => {});

    await autoScroll(page);

    const { textContent, links } = await page.evaluate(() => {
      const text = document.body.innerText;
      const anchors = Array.from(document.querySelectorAll("a[href]"));
      const linkData = anchors
        .map((a) => ({
          text: (a as HTMLAnchorElement).innerText.trim(),
          href: (a as HTMLAnchorElement).href,
        }))
        .filter((l) => l.text.length > 2 && l.text.length < 200);
      return { textContent: text, links: linkData };
    });

    const baseUrl = page.url();
    const fullPageContent = [
      "=== PAGE TEXT ===",
      textContent.slice(0, 15000),
      "",
      "=== LINKS FOUND ON PAGE ===",
      links.map((l) => `[${l.text}](${l.href})`).join("\n").slice(0, 10000),
    ].join("\n");

    // Hash check — skip Gemini if page hasn't changed
    const contentHash = hashContent(textContent);
    const { data: hashRow } = await supabase.from("meta").select("value").eq("key", hashKey).single();

    logStatus(`Gemini: page loaded, extracting text content...`);
    if (hashRow?.value === contentHash) {
      logStatus(`Gemini: page unchanged — using cached results`);
      console.log(`[scraper] page unchanged, using cached postings`);
      const { data: cachedRow } = await supabase.from("meta").select("value").eq("key", cacheKey).single();
      if (cachedRow?.value) return JSON.parse(cachedRow.value) as Posting[];
    }

    const jobs = await extractJobsWithGemini(fullPageContent, baseUrl, settings);

    await supabase.from("meta").upsert({ key: hashKey, value: contentHash });
    await supabase.from("meta").upsert({ key: cacheKey, value: JSON.stringify(jobs) });

    return jobs;
  } finally {
    await page.close();
  }
}

async function extractJobsWithGemini(
  pageContent: string,
  pageUrl: string,
  settings: ScrapeSettings
): Promise<Posting[]> {
  const regionNote = settings.preferred_regions.length > 0
    ? `ONLY extract jobs located in or near: ${settings.preferred_regions.join(" OR ")}. Skip all others.`
    : "";

  const prompt = `
You are a job posting extractor. Extract ALL job postings from the following careers page content.
Page URL: ${pageUrl}
${regionNote}

Return ONLY valid JSON — no markdown, no explanation.
{
  "jobs": [
    {
      "title": "exact job title",
      "location": "location or empty string",
      "url": "full URL to this specific job, or empty string",
      "postedDate": "posted date text as shown, or empty string",
      "description": "brief description or department if available"
    }
  ]
}

Rules:
- Only real job postings. Skip nav, footers, "About Us", "Privacy Policy" etc.
- If zero jobs found, return {"jobs": []}
- Extract every unique job, do not skip any

Page content:
${pageContent}
`.trim();

  try {
    logStatus(`Gemini: sending page to AI for job extraction...`);
    const result = await generateContentWithRetry(prompt);
    const text = result.response.text().trim().replace(/^```json?\s*/i, "").replace(/```\s*$/, "");
    const parsed = JSON.parse(text);
    const jobs: Record<string, unknown>[] = parsed.jobs ?? [];
    console.log(`[scraper] Gemini extracted ${jobs.length} job(s)`);
    logStatus(`Gemini: extracted ${jobs.length} job(s)`);

    return jobs
      .map((job, idx) => ({
        id: stableId(String(job.url || `${pageUrl}#${idx}`)),
        title: String(job.title ?? ""),
        location: String(job.location ?? ""),
        url: String(job.url ?? pageUrl),
        postedDate: String(job.postedDate ?? ""),
        description: String(job.description ?? job.title ?? "").slice(0, 2000),
      }))
      .filter((j) => j.title.length > 0);
  } catch (err) {
    console.error("[scraper] Gemini extraction failed:", err);
    return [];
  }
}

async function autoScroll(page: import("puppeteer").Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      let total = 0;
      const timer = setInterval(() => {
        window.scrollBy(0, 400);
        total += 400;
        if (total >= document.body.scrollHeight || total > 5000) {
          clearInterval(timer);
          window.scrollTo(0, 0);
          resolve();
        }
      }, 150);
    });
  });
  await new Promise((r) => setTimeout(r, 1500));
}

function stableId(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
