import { getServiceClient } from "./supabase";
import { scorePosting } from "./scorer";
import type { Posting, Profile } from "./types";
import { logStatus } from "./syncStatus";

export interface MatchedPosting {
  company: string;
  title: string;
  location: string;
  postedDate: string;
  score: number;
  matchedRole: string | null;
  matchedSkills: string[];
  totalSkills: number;
  url: string;
}

/**
 * Full lifecycle reconciliation for one company's postings:
 *   - Genuinely new (not in table)       → insert, score, alert
 *   - Open but gone from current fetch   → mark closed
 *   - Closed but back in current fetch   → repost → re-score, re-alert, reopen
 *   - Open and still present             → skip
 * On first run (nothing in table yet), seeds all postings silently with no alerts.
 * Returns matched postings (score ≥ 70) ready for email.
 */
export function parseDateString(str: string | undefined): string | null {
  if (!str) return null;
  const s = str.toLowerCase().trim();
  const now = Date.now();
  if (s.includes("just now") || s.includes("today") || s.includes("hour") || s.includes("hr") || s.includes("min")) {
    return new Date(now).toISOString();
  }
  if (s.includes("yesterday")) {
    return new Date(now - 86400000).toISOString();
  }
  const daysMatch = s.match(/(\d+)\s*days?/);
  if (daysMatch) return new Date(now - parseInt(daysMatch[1]) * 86400000).toISOString();
  const weeksMatch = s.match(/(\d+)\s*weeks?/);
  if (weeksMatch) return new Date(now - parseInt(weeksMatch[1]) * 7 * 86400000).toISOString();
  const monthsMatch = s.match(/(\d+)\s*months?/);
  if (monthsMatch) return new Date(now - parseInt(monthsMatch[1]) * 30 * 86400000).toISOString();
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString();
  return null;
}

export async function processPostings(
  companyId: string,
  companyName: string,
  currentPostings: Posting[],
  profile: Profile
): Promise<MatchedPosting[]> {
  const supabase = getServiceClient();

  const { data: rows } = await supabase
    .from("seen_postings")
    .select("id, posting_id, status")
    .eq("company_id", companyId);

  const existing = rows ?? [];
  const isFirstRun = existing.length === 0;
  const currentIds = new Set(currentPostings.map((p) => p.id));

  // Mark open-but-gone postings as closed
  const toClose = existing.filter(
    (r) => r.status === "open" && !currentIds.has(r.posting_id)
  );
  if (toClose.length > 0) {
    await supabase
      .from("seen_postings")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .in(
        "id",
        toClose.map((r) => r.id)
      );
  }

  const seenOpen = new Set(
    existing.filter((r) => r.status === "open").map((r) => r.posting_id)
  );
  const seenClosed = new Map(
    existing
      .filter((r) => r.status === "closed")
      .map((r) => [r.posting_id, r.id])
  );

  // Postings that need scoring: genuinely new + reposted
  const toScore: Posting[] = [];

  // Genuinely new — not in table at all
  const knownIds = new Set(existing.map((r) => r.posting_id));
  const brandNew = currentPostings.filter((p) => !knownIds.has(p.id));
  if (brandNew.length > 0) {
    await supabase.from("seen_postings").insert(
      brandNew.map((p) => ({
        company_id: companyId,
        posting_id: p.id,
        title: p.title,
        location: p.location,
        url: p.url,
        posted_date: parseDateString(p.postedDate),
        status: "open",
      }))
    );
    if (!isFirstRun) toScore.push(...brandNew);
  }

  // Reposted — was closed, now back
  const reposted = currentPostings.filter((p) => seenClosed.has(p.id));
  if (reposted.length > 0) {
    await supabase
      .from("seen_postings")
      .update({ status: "open", closed_at: null })
      .in(
        "id",
        reposted.map((p) => seenClosed.get(p.id)!)
      );
    toScore.push(...reposted);
  }

  // Still open and present — nothing to do
  const _ = currentPostings.filter((p) => seenOpen.has(p.id));

  if (toScore.length === 0) return [];

  // Fetch the newly inserted/reopened row IDs so we can write match_log
  const { data: scoringRows } = await supabase
    .from("seen_postings")
    .select("id, posting_id")
    .eq("company_id", companyId)
    .in("posting_id", toScore.map((p) => p.id));

  const rowById = new Map((scoringRows ?? []).map((r) => [r.posting_id, r.id]));
  const emailQueue: MatchedPosting[] = [];

  // Fetch user CV
  const { data: cvData } = await supabase.from("meta").select("value").eq("key", "user_cv").single();
  const userCv = cvData?.value;

  // If we have a CV, use AI for bulk scoring
  let aiScores = new Map<string, { score: number, matchedSkills: string[] }>();
  if (userCv && process.env.GEMINI_API_KEY) {
    try {
      logStatus(`Gemini: scoring ${toScore.length} new job(s) against your CV...`);
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

      const payload = toScore.map(p => ({ id: p.id, title: p.title, desc: p.description || p.title }));
      const prompt = `You are an expert recruiter. Compare the following job postings against the user's CV.
Return ONLY valid JSON in this exact shape: { "results": [{ "id": "job_id", "score": 85, "matchedSkills": ["skill1"] }] }
Score 0-100 based strictly on how well the CV fits the requirements. If it's a perfect fit, score 90-100. If it's completely irrelevant or way too senior, score <40.

USER CV:
${userCv.slice(0, 10000)}

JOB POSTINGS:
${JSON.stringify(payload)}
`;
      const res = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      });
      const clean = res.response.text().trim().replace(/^```json?\s*/i, "").replace(/```\s*$/, "");
      const parsed = JSON.parse(clean);
      for (const r of parsed.results || []) {
        aiScores.set(r.id, { score: r.score, matchedSkills: r.matchedSkills || [] });
      }
      logStatus(`Gemini: scoring complete — ${aiScores.size} job(s) scored`);
    } catch (e) {
      logStatus(`Gemini: scoring failed, using keyword fallback`);
      console.error("[processPostings] AI scoring failed, falling back to standard scoring", e);
    }
  }

  for (const posting of toScore) {
    const rowId = rowById.get(posting.id);
    if (!rowId) continue;

    const baseResult = scorePosting(posting.title, posting.description, profile);
    const aiResult = aiScores.get(posting.id);
    
    const finalScore = aiResult ? aiResult.score : baseResult.score;
    const finalSkills = aiResult ? aiResult.matchedSkills : baseResult.matchedSkills;

    await supabase.from("match_log").insert({
      posting_id: rowId,
      score: finalScore,
      matched_role: baseResult.matchedRole,
      matched_skills: finalSkills,
      alerted: finalScore >= 70,
    });

    if (finalScore >= 70) {
      emailQueue.push({
        company: companyName,
        title: posting.title,
        location: posting.location,
        postedDate: posting.postedDate,
        score: finalScore,
        matchedRole: baseResult.matchedRole,
        matchedSkills: finalSkills,
        totalSkills: profile.core_skills.length,
        url: posting.url,
      });
    }
  }

  return emailQueue;
}
