import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    
    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Extract text from PDF natively using Gemini 1.5 Flash
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set");

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });

    const prompt = `Please precisely extract all the raw text from this resume/CV, as well as a list of up to 15 key professional skills/technologies mentioned in the CV.
Return ONLY valid JSON in this exact format:
{
  "text": "the raw extracted text of the CV...",
  "keywords": ["React", "TypeScript", "Project Management", "AWS"]
}`;
    
    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: buffer.toString("base64"),
          mimeType: "application/pdf",
        },
      },
    ]);

    const clean = result.response.text().trim().replace(/^```json?\s*/i, "").replace(/```\s*$/, "");
    let parsed: { text: string; keywords: string[] };
    try {
      parsed = JSON.parse(clean);
    } catch (e) {
      throw new Error("Failed to parse Gemini response as JSON");
    }

    const { text, keywords } = parsed;

    if (!text || text.length < 50) {
      return NextResponse.json({ error: "Could not extract meaningful text from this PDF." }, { status: 400 });
    }

    // Save to the database
    const supabase = getServiceClient();
    await Promise.all([
      supabase.from("meta").upsert({ key: "user_cv", value: text }),
      supabase.from("meta").upsert({ key: "user_cv_keywords", value: JSON.stringify(keywords || []) })
    ]);

    return NextResponse.json({ success: true, chars: text.length, keywords });
  } catch (err: any) {
    console.error("CV parse error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
