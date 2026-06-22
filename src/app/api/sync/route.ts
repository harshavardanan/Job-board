import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";
import { scrapeJobs, closeBrowser, type ScrapeSettings } from "@/lib/scraper";
import { processPostings } from "@/lib/processPostings";
import { sendMatchEmail } from "@/lib/email";
import { logStatus, setSyncing } from "@/lib/syncStatus";
import type { Profile } from "@/lib/types";

export async function POST() {
  setSyncing(true);
  const supabase = getServiceClient();
  logStatus("Sync started — loading companies...");

  await supabase.from("seen_postings").delete().eq("title", "");

  const [{ data: companies }, { data: profileRow }, { data: metaRow }] = await Promise.all([
    supabase.from("companies").select("id, name, url, platform_type"),
    supabase.from("profile").select("*").eq("id", 1).single(),
    supabase.from("meta").select("value").eq("key", "scrape_prefs").single()
  ]);

  const profile: Profile = profileRow ?? { target_roles: [], core_skills: [], exclude_if: [] };

  let scrapeSettings: ScrapeSettings = {
    preferred_regions: ["UK"],
    date_posted: "any",
    seniority: [],
  };
  try {
    if (metaRow?.value) scrapeSettings = JSON.parse(metaRow.value);
  } catch {}

  const results: Record<string, number> = {};
  const emailQueue: Parameters<typeof sendMatchEmail>[0] = [];

  const allCompanies = companies ?? [];
  logStatus(`Found ${allCompanies.length} companies to sync`);

  for (const company of allCompanies) {
    try {
      logStatus(`Syncing ${company.name}...`);
      const postings = await scrapeJobs(company.url, scrapeSettings);
      const matches = await processPostings(company.id, company.name, postings, profile);
      emailQueue.push(...matches);
      results[company.name] = postings.length;
      logStatus(`${company.name} done — ${postings.length} open, ${matches.length} match(es)`);
    } catch (err) {
      results[company.name] = -1;
      logStatus(`${company.name} failed: ${(err as Error).message}`);
      console.error(`[sync] ${company.name}:`, err);
    }
  }

  await closeBrowser();

  if (emailQueue.length > 0) {
    await sendMatchEmail(emailQueue);
  }

  await supabase
    .from("meta")
    .upsert({ key: "last_run_at", value: new Date().toISOString() });

  logStatus(`Sync complete`);
  setSyncing(false);

  return NextResponse.json({ ok: true, results });
}
