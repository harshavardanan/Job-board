import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";

export async function GET() {
  const supabase = getServiceClient();

  const { data, error } = await supabase
    .from("jobs")
    .select(
      "id, title, location, url, description, posted_date, created_at, score, matched_skills, score_reasoning, scored_at, emailed, company_id, companies(name)"
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const jobs = (data ?? []).map((row: any) => ({
    id: row.id,
    company_id: row.company_id,
    company: row.companies?.name ?? "—",
    title: row.title ?? "",
    location: row.location ?? "",
    url: row.url ?? "",
    description: row.description ?? "",
    posted_date: row.posted_date,
    created_at: row.created_at,
    score: row.score,
    matched_skills: row.matched_skills ?? [],
    score_reasoning: row.score_reasoning,
    scored_at: row.scored_at,
    emailed: row.emailed,
  }));

  return NextResponse.json(jobs);
}
