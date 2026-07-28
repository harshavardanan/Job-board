import { GoogleGenerativeAI } from "@google/generative-ai";
import type { JobScoreResult } from "./types";

interface JobToScore {
  id: string;
  title: string;
  description: string;
}

async function generateWithRetry(prompt: string, maxRetries = 3) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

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
        console.log(`[scoring] Rate limited. Retrying in ${Math.round(delayMs / 1000)}s...`);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw new Error("Max retries exceeded");
}

/**
 * Compares each job against the full CV text using Gemini, in one batched call.
 * Returns a result per job id; jobs Gemini fails to return a result for are omitted.
 */
export async function scoreJobsWithGemini(
  jobs: JobToScore[],
  cv: string
): Promise<JobScoreResult[]> {
  if (jobs.length === 0) return [];

  const payload = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    desc: (j.description || j.title).slice(0, 4000),
  }));

  const prompt = `
You are an expert technical recruiter. Compare each job posting below against the candidate's CV.
Score 0-100 based strictly on how well the CV fits the role's requirements (skills, seniority, domain).
A perfect fit scores 90-100. A role the candidate is unqualified for, wildly overqualified for, or
irrelevant to their background scores under 40.

Return ONLY valid JSON in this exact shape, one entry per job:
{ "results": [{ "id": "job_id", "score": 85, "matchedSkills": ["skill1", "skill2"], "reasoning": "one short sentence" }] }

CANDIDATE CV:
${cv.slice(0, 10000)}

JOB POSTINGS:
${JSON.stringify(payload)}
`.trim();

  const result = await generateWithRetry(prompt);
  const clean = result.response
    .text()
    .trim()
    .replace(/^```json?\s*/i, "")
    .replace(/```\s*$/, "");

  const parsed = JSON.parse(clean);
  const results: Record<string, unknown>[] = parsed.results ?? [];

  return results
    .map((r) => ({
      id: String(r.id ?? ""),
      score: Math.max(0, Math.min(100, Math.round(Number(r.score) || 0))),
      matchedSkills: Array.isArray(r.matchedSkills) ? r.matchedSkills.map(String) : [],
      reasoning: String(r.reasoning ?? ""),
    }))
    .filter((r) => r.id.length > 0);
}
