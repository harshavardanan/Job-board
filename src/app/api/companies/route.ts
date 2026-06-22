import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";
import { scrapeJobs, closeBrowser, type ScrapeSettings } from "@/lib/scraper";
import { parseDateString } from "@/lib/processPostings";

export async function GET() {
  const supabase = getServiceClient();

  const [{ data: companies }, { data: postings }] = await Promise.all([
    supabase.from("companies").select("id, name, url, platform_type").order("name"),
    supabase.from("seen_postings").select("company_id, first_seen_at, status"),
  ]);

  const cutoff = Date.now() - 24 * 60 * 60 * 1000;

  const result = (companies ?? []).map((c) => ({
    ...c,
    total_open: (postings ?? []).filter((p) => p.company_id === c.id && p.status === "open").length,
    new_count: (postings ?? []).filter(
      (p) => p.company_id === c.id && new Date(p.first_seen_at).getTime() > cutoff
    ).length,
  }));

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const { url, name } = await req.json();
  if (!url) return NextResponse.json({ error: "URL required" }, { status: 400 });

  let parsed: URL;
  try { parsed = new URL(url); }
  catch { return NextResponse.json({ error: "Invalid URL" }, { status: 400 }); }

  const derivedName = name?.trim() ||
    parsed.hostname.replace(/^(www\.|jobs\.|boards\.|careers\.)/, "").split(".")[0];

  const supabase = getServiceClient();
  const { data: inserted, error } = await supabase
    .from("companies")
    .insert({ name: derivedName, url, platform_type: "scrape" })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "Already tracked" }, { status: 409 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Read scrape settings from meta table
  const { data: metaRow } = await supabase
    .from("meta").select("value").eq("key", "scrape_prefs").single();

  let scrapeSettings: ScrapeSettings = {
    preferred_regions: ["UK"],
    date_posted: "any",
    seniority: [],
  };
  try {
    if (metaRow?.value) scrapeSettings = JSON.parse(metaRow.value);
  } catch { }

  // Scrape with filters applied on the page, then seed
  try {
    const postings = await scrapeJobs(url, scrapeSettings);
    await closeBrowser();
    if (postings.length > 0) {
      const rows = postings.map((p) => ({
        company_id: inserted.id,
        posting_id: p.id,
        title: p.title,
        location: p.location,
        url: p.url,
        posted_date: parseDateString(p.postedDate),
        status: "open",
      }));
      console.log("[seed] sample row:", JSON.stringify(rows[0]));
      const { error: insertError, status: insertStatus } = await supabase.from("seen_postings").insert(rows);
      console.log("[seed] insert status:", insertStatus, "error:", insertError);
    }
  } catch (err) {
    console.error("[seed] failed to scrape initial postings:", err);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  const supabase = getServiceClient();
  await supabase.from("companies").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
