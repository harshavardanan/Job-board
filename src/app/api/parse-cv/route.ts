import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const PROMPT = (cv: string) => `
You are a CV parser. Extract keywords from the CV text below and return ONLY valid JSON — no markdown, no explanation, nothing else.

Return this exact shape:
{
  "target_roles": ["job titles this candidate is targeting or suits"],
  "core_skills": ["technical skills, frameworks, languages, tools found in the CV"],
  "exclude_if": ["seniority levels or requirements the candidate cannot meet, e.g. '10+ years', 'SC clearance required'"]
}

CV:
${cv}
`.trim();

export async function POST(req: NextRequest) {
  const { cv } = await req.json();
  if (!cv?.trim()) return NextResponse.json({ error: "CV text required" }, { status: 400 });

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const result = await model.generateContent(PROMPT(cv));
  const text = result.response.text().trim();

  let parsed: { target_roles: string[]; core_skills: string[]; exclude_if: string[] };
  try {
    const clean = text.replace(/^```json?\s*/i, "").replace(/```\s*$/, "").trim();
    parsed = JSON.parse(clean);
  } catch {
    return NextResponse.json({ error: "Gemini returned unparseable JSON", raw: text }, { status: 500 });
  }

  return NextResponse.json(parsed);
}
