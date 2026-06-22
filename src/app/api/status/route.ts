import { NextResponse } from "next/server";
import { getStatus } from "@/lib/syncStatus";

export async function GET() {
  return NextResponse.json(getStatus());
}
