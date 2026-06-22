import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { getServiceClient } from "../src/lib/supabase";
import { scrapeJobs, closeBrowser } from "../src/lib/scraper"; // Import closeBrowser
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
      target_roles: ["*"], 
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
      
      // CRITICAL FIX: Add a 4-second delay between requests to prevent 429 Rate Limits
      console.log(`[cron] Pausing for 4 seconds to respect API rate limits...`);
      await new Promise(resolve => setTimeout(resolve, 4000));
    }

    if (allNewMatches.length > 0) {
      console.log(`[cron] Found ${allNewMatches.length} new high matches. Sending email...`);
      await sendMatchEmail(allNewMatches);
    } else {
      console.log("[cron] No new high matches found.");
    }

  } catch (err) {
    console.error("[cron] Sync cycle failed:", err);
  } finally {
    // CRITICAL FIX: Close Puppeteer so the process can shut down
    await closeBrowser();
  }

  console.log("[cron] Sync cycle finished.\n");
}

async function main() {
  console.log("=== Job Scraper Cron Started ===");
  await runCronSync();
  console.log("=== Job Scraper Cron Completed Successfully ===");
  
  // CRITICAL FIX: Exit the process to tell GitHub Actions the job is done
  process.exit(0); 
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});