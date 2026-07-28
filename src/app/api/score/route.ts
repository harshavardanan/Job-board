import { NextResponse } from "next/server";
import { scoreNewJobs } from "@/lib/scoreNewJobs";
import { cleanupOldRejections } from "@/lib/cleanupApplications";

export async function POST() {
  try {
    const result = await scoreNewJobs();
    const removedRejections = await cleanupOldRejections();
    return NextResponse.json({ ok: true, ...result, removedRejections });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
