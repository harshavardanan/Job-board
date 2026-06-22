import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { getServiceClient } from "../src/lib/supabase";
import { scrapeJobs } from "../src/lib/scraper";
import { processPostings, type MatchedPosting } from "../src/lib/processPostings";
import { sendMatchEmail } from "../src/lib/email";

const supabase = getServiceClient();

async function runCronSync() {
  console.log(`[cron] Starting sync cycle at ${new Date().toISOString()}`);
  
  try {
    const { data: companies } = await supabase.from("companies").select("*");
    if (!companies || companies.length === 0) {
      console.log("[cron] No companies to sync.");
      return;
    }

    const { data: metaRows } = await supabase.from("meta").select("key, value");
    const meta: Record<string, any> = {};
    for (const r of metaRows || []) meta[r.key] = r.value;

    const prefs = meta.scrape_prefs ? JSON.parse(meta.scrape_prefs) : { preferred_regions: [], date_posted: "any", seniority: [] };
    const profile = {
      id: 1,
      target_roles: ["*"], // overridden by CV scoring
      core_skills: [],
      exclude_if: []
    };

    const allNewMatches: MatchedPosting[] = [];

    for (const company of companies) {
      try {
        console.log(`[cron] Syncing company: ${company.name}`);
        const extracted = await scrapeJobs(company.url, prefs);
        const matches = await processPostings(company.id, company.name, extracted, profile);
        allNewMatches.push(...matches);
      } catch (err) {
        console.error(`[cron] Failed to sync ${company.name}:`, err);
      }
    }

    if (allNewMatches.length > 0) {
      console.log(`[cron] Found ${allNewMatches.length} new high matches. Sending email...`);
      await sendMatchEmail(allNewMatches);
    } else {
      console.log("[cron] No new high matches found.");
    }

  } catch (err) {
    console.error("[cron] Sync cycle failed:", err);
  }

  console.log("[cron] Sync cycle finished.\n");
}

async function main() {
  console.log("=== Job Scraper Cron Started ===");
  console.log("Running immediate check on startup...");
  await runCronSync();

  // Calculate ms until next top-of-hour
  function msUntilNextHour(): number {
    const now = new Date();
    const next = new Date(now);
    next.setHours(now.getHours() + 1, 0, 0, 0); // next XX:00:00
    return next.getTime() - now.getTime();
  }

  function scheduleNext() {
    const delay = msUntilNextHour();
    const nextRun = new Date(Date.now() + delay);
    console.log(`[cron] Next sync scheduled at ${nextRun.toLocaleTimeString()} (in ${Math.round(delay / 60000)}m)`);
    
    setTimeout(async () => {
      await runCronSync();
      scheduleNext(); // schedule the following hour
    }, delay);
  }

  scheduleNext();
}

main().catch(console.error);
