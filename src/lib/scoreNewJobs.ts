import { getServiceClient } from "./supabase";
import { scoreJobsWithGemini } from "./scoring";
import { sendMatchEmail } from "./email";
import { logStatus } from "./syncStatus";
import type { Job } from "./types";

const DEFAULT_EMAIL_THRESHOLD = 70;

interface JobRow {
  id: string;
  title: string;
  location: string | null;
  url: string | null;
  description: string | null;
  posted_date: string | null;
  created_at: string;
  score: number | null;
  matched_skills: string[] | null;
  score_reasoning: string | null;
  scored_at: string | null;
  emailed: boolean;
  company_id: string | null;
  companies: { name: string } | { name: string }[] | null;
}

function companyName(row: JobRow): string {
  const c = row.companies;
  if (!c) return "—";
  return Array.isArray(c) ? (c[0]?.name ?? "—") : c.name;
}

function toJob(row: JobRow): Job {
  return {
    id: row.id,
    company_id: row.company_id,
    company: companyName(row),
    title: row.title,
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
  };
}

export interface ScoreNewJobsResult {
  scored: number;
  emailed: number;
}

export async function scoreNewJobs(): Promise<ScoreNewJobsResult> {
  const supabase = getServiceClient();

  const [{ data: cvRow }, { data: thresholdRow }, { data: unscoredRows }] =
    await Promise.all([
      supabase.from("meta").select("value").eq("key", "user_cv").single(),
      supabase
        .from("meta")
        .select("value")
        .eq("key", "email_threshold")
        .single(),
      supabase
        .from("jobs")
        .select(
          "id, title, location, url, description, posted_date, created_at, score, matched_skills, score_reasoning, scored_at, emailed, company_id, companies(name)",
        )
        .is("score", null),
    ]);

  const cv = cvRow?.value;
  const threshold = thresholdRow?.value
    ? Number(thresholdRow.value)
    : DEFAULT_EMAIL_THRESHOLD;
  const rows = (unscoredRows ?? []) as unknown as JobRow[];

  if (rows.length === 0) return { scored: 0, emailed: 0 };

  if (!cv) {
    logStatus("Skipping scoring — no CV uploaded yet");
    return { scored: 0, emailed: 0 };
  }
  if (!process.env.GEMINI_API_KEY) {
    logStatus("Skipping scoring — GEMINI_API_KEY not set");
    return { scored: 0, emailed: 0 };
  }

  logStatus(`Gemini: scoring ${rows.length} new job(s) against your CV...`);

  let results;
  try {
    results = await scoreJobsWithGemini(
      rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description ?? "",
      })),
      cv,
    );
  } catch (err) {
    logStatus(`Gemini: scoring failed — ${(err as Error).message}`);
    console.error("[scoreNewJobs] Gemini scoring failed:", err);
    return { scored: 0, emailed: 0 };
  }

  const scoredAt = new Date().toISOString();
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const toEmail: Job[] = [];

  for (const result of results) {
    const row = rowById.get(result.id);
    if (!row) continue;

    await supabase
      .from("jobs")
      .update({
        score: result.score,
        matched_skills: result.matchedSkills,
        score_reasoning: result.reasoning,
        scored_at: scoredAt,
      })
      .eq("id", result.id);

    if (result.score >= threshold && !row.emailed) {
      toEmail.push(
        toJob({
          ...row,
          score: result.score,
          matched_skills: result.matchedSkills,
          score_reasoning: result.reasoning,
          scored_at: scoredAt,
        }),
      );
    }
  }

  logStatus(`Gemini: scored ${results.length} job(s)`);

  let emailedCount = 0;
  if (toEmail.length > 0) {
    try {
      await sendMatchEmail(toEmail);
      await supabase
        .from("jobs")
        .update({ emailed: true })
        .in(
          "id",
          toEmail.map((j) => j.id),
        );
      emailedCount = toEmail.length;
      logStatus(`Email: sent ${toEmail.length} match alert(s)`);
    } catch (err) {
      logStatus(`Email: send failed — ${(err as Error).message}`);
      console.error("[scoreNewJobs] sendMatchEmail failed:", err);
    }
  }

  await supabase
    .from("meta")
    .upsert({ key: "last_scored_at", value: scoredAt });

  return { scored: results.length, emailed: emailedCount };
}
