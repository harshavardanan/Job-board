import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { scoreNewJobs } from "../src/lib/scoreNewJobs";
import { cleanupOldRejections } from "../src/lib/cleanupApplications";

async function main() {
  console.log(`[score] Starting scoring pass at ${new Date().toISOString()}`);
  try {
    const { scored, emailed } = await scoreNewJobs();
    console.log(`[score] Done — scored ${scored} job(s), emailed ${emailed} match(es).`);

    const removed = await cleanupOldRejections();
    console.log(`[score] Cleanup — removed ${removed} rejection(s) older than 30 days.`);
  } catch (err) {
    console.error("[score] Fatal error:", err);
    process.exit(1);
  }
  process.exit(0);
}

main();
