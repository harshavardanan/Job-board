"use client";

import type { Application, ApplicationStatus } from "@/lib/types";

interface ApplicationsListProps {
  applications: Application[];
  onRefresh: () => void;
  refreshing: boolean;
}

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  under_review: "Under Review",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

const STATUS_CLASS: Record<ApplicationStatus, string> = {
  applied: "cyan",
  under_review: "yellow",
  interview: "yellow",
  offer: "green",
  rejected: "red",
};

function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function ApplicationsList({ applications, onRefresh, refreshing }: ApplicationsListProps) {
  const sorted = [...applications].sort(
    (a, b) => new Date(b.last_update_at).getTime() - new Date(a.last_update_at).getTime()
  );

  return (
    <div className="panel panel-main">
      <div className="panel-header">
        <div>
          Applications <span className="panel-count">{sorted.length} tracked</span>
        </div>
        <button className="btn primary" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "..." : "REFRESH"}
        </button>
      </div>

      <div className="jobs-list">
        {sorted.length === 0 ? (
          <div className="empty-row">
            No applications tracked yet — ask Claude to scan your inbox and add updates.
          </div>
        ) : (
          sorted.map((a) => (
            <div className="job-row" key={a.id}>
              <div className="job-line1">
                <div className="job-title">
                  <span className={`status-badge ${STATUS_CLASS[a.status]}`}>
                    {STATUS_LABEL[a.status]}
                  </span>{" "}
                  {a.title}
                </div>
                <div className="job-time">{timeAgo(a.last_update_at)}</div>
              </div>
              <div className="job-line2">
                <div className="job-meta-left">
                  <span style={{ color: "var(--cyan)" }}>[{a.company}]</span>
                  {a.applied_date && <span>applied {timeAgo(a.applied_date)}</span>}
                </div>
                {a.notes && <div className="job-meta-right app-notes">{a.notes}</div>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
