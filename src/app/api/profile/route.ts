import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";

export async function GET() {
  const supabase = getServiceClient();
  
  const [{ data: profile }, { data: meta }] = await Promise.all([
    supabase.from("profile").select("*").eq("id", 1).single(),
    supabase.from("meta").select("key, value").in("key", ["scrape_prefs", "user_cv_keywords"])
  ]);

  let scrapePrefs = { preferred_regions: ["UK"], date_posted: "any", seniority: [] };
  let cvKeywords: string[] = [];

  try {
    for (const row of meta || []) {
      if (row.key === "scrape_prefs") scrapePrefs = JSON.parse(row.value);
      if (row.key === "user_cv_keywords") cvKeywords = JSON.parse(row.value);
    }
  } catch {}

  return NextResponse.json({
    target_roles: profile?.target_roles ?? [],
    core_skills: profile?.core_skills ?? [],
    exclude_if: profile?.exclude_if ?? [],
    cv_keywords: cvKeywords,
    ...scrapePrefs
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const supabase = getServiceClient();

  const { data: existing } = await supabase.from("profile").select("*").eq("id", 1).single();

  const profileMerged = {
    id: 1,
    target_roles: body.target_roles ?? existing?.target_roles ?? [],
    core_skills: body.core_skills ?? existing?.core_skills ?? [],
    exclude_if: body.exclude_if ?? existing?.exclude_if ?? [],
  };

  const scrapePrefs = {
    preferred_regions: body.preferred_regions ?? ["UK"],
    date_posted: body.date_posted ?? "any",
    seniority: body.seniority ?? [],
  };

  const [profileRes, metaRes] = await Promise.all([
    supabase.from("profile").upsert(profileMerged),
    supabase.from("meta").upsert({ key: "scrape_prefs", value: JSON.stringify(scrapePrefs) })
  ]);

  if (profileRes.error) return NextResponse.json({ error: profileRes.error.message }, { status: 500 });
  if (metaRes.error) return NextResponse.json({ error: metaRes.error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
