import { getServiceClient } from "./supabase";
import { logStatus } from "./syncStatus";

const REJECTED_RETENTION_DAYS = 30;

/**
 * Deletes application rows that were rejected more than 30 days ago.
 * Safe to call repeatedly — only touches rows with status = 'rejected'
 * and a rejected_at older than the retention window.
 */
export async function cleanupOldRejections(): Promise<number> {
  const supabase = getServiceClient();
  const cutoff = new Date(Date.now() - REJECTED_RETENTION_DAYS * 86400000).toISOString();

  const { data, error } = await supabase
    .from("applications")
    .delete()
    .eq("status", "rejected")
    .lt("rejected_at", cutoff)
    .select("id");

  if (error) {
    logStatus(`Cleanup: failed to remove old rejections — ${error.message}`);
    console.error("[cleanupOldRejections] failed:", error);
    return 0;
  }

  const count = data?.length ?? 0;
  if (count > 0) logStatus(`Cleanup: removed ${count} rejection(s) older than ${REJECTED_RETENTION_DAYS}d`);
  return count;
}
