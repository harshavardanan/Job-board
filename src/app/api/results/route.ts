import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";

export async function GET() {
  const supabase = getServiceClient();

  const { data, error } = await supabase
    .from("seen_postings")
    .select("id, title, location, url, first_seen_at, posted_date, company_id, companies(name), match_log(score, matched_skills, matched_role)")
    .eq("status", "open")
    .order("posted_date", { ascending: false, nullsFirst: false })
    .limit(500);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const postings = (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title ?? "",
    company: row.companies?.name ?? "—",
    location: row.location ?? "",
    posted_date: row.posted_date || row.first_seen_at,
    first_seen_at: row.first_seen_at,
    url: row.url ?? "",
    score: row.match_log?.[0]?.score ?? null,
    matched_skills: row.match_log?.[0]?.matched_skills ?? [],
    matched_role: row.match_log?.[0]?.matched_role ?? null,
  }));

  return NextResponse.json(postings);
}
