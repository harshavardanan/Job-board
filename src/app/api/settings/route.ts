import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase";

const DEFAULT_THRESHOLD = 70;

export async function GET() {
  const supabase = getServiceClient();

  const { data: meta } = await supabase
    .from("meta")
    .select("key, value")
    .in("key", ["user_cv_keywords", "email_threshold"]);

  let cvKeywords: string[] = [];
  let emailThreshold = DEFAULT_THRESHOLD;

  for (const row of meta || []) {
    if (row.key === "user_cv_keywords") {
      try {
        cvKeywords = JSON.parse(row.value);
      } catch {}
    }
    if (row.key === "email_threshold") {
      const n = Number(row.value);
      if (!isNaN(n)) emailThreshold = n;
    }
  }

  return NextResponse.json({ cv_keywords: cvKeywords, email_threshold: emailThreshold });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const threshold = Number(body.email_threshold);
  if (isNaN(threshold) || threshold < 0 || threshold > 100) {
    return NextResponse.json({ error: "email_threshold must be 0-100" }, { status: 400 });
  }

  const supabase = getServiceClient();
  const { error } = await supabase
    .from("meta")
    .upsert({ key: "email_threshold", value: String(threshold) });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
