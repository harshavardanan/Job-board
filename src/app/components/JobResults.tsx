"use client";

import { useState } from "react";
import type { Job } from "@/lib/types";

interface JobResultsProps {
  jobs: Job[];
  onScore: () => void;
  scoring: boolean;
}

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

export default function JobResults({ jobs, onScore, scoring }: JobResultsProps) {
  const [tab, setTab] = useState<"latest" | "all">("latest");
  const [search, setSearch] = useState("");

  const filter = search.trim().toLowerCase();
  let filtered = filter
    ? jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(filter) ||
          j.company.toLowerCase().includes(filter) ||
          j.location.toLowerCase().includes(filter)
      )
    : jobs;

  if (tab === "latest") {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    filtered = filtered.filter((j) => new Date(j.created_at).getTime() >= dayAgo);
  }

  filtered = [...filtered].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="panel panel-main">
      <div className="jobs-nav">
        <span
          className={`jobs-nav-item ${tab === "latest" ? "active" : ""}`}
          onClick={() => setTab("latest")}
        >
          Latest
        </span>
        <span
          className={`jobs-nav-item ${tab === "all" ? "active" : ""}`}
          onClick={() => setTab("all")}
        >
          All
        </span>
        <input
          className="jobs-search"
          type="text"
          placeholder="filter roles..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="panel-header">
        <div>
          Jobs <span className="panel-count" style={{ marginLeft: 6 }}>{filtered.length} found</span>
        </div>
        <button className="btn primary" onClick={onScore} disabled={scoring}>
          {scoring ? "SCORING..." : "SCORE NEW"}
        </button>
      </div>

      <div className="jobs-list">
        {filtered.length === 0 ? (
          <div className="empty-row">No jobs yet — add one via Supabase and it'll show up here.</div>
        ) : (
          filtered.map((j) => (
            <div className="job-row" key={j.id} title={j.score_reasoning ?? ""}>
              <div className="job-line1">
                <div className="job-title">
                  <span
                    className={`score-tag ${
                      j.score === null || j.score < 40 ? "lo" : j.score < 70 ? "mid" : ""
                    }`}
                  >
                    [{j.score !== null ? `${j.score}%` : "NEW"}]
                    {j.score !== null && j.score >= 85 && " 🔥"}
                  </span>{" "}
                  {j.url ? (
                    <a href={j.url} target="_blank" rel="noreferrer">
                      {j.title}
                    </a>
                  ) : (
                    j.title
                  )}
                </div>
                <div className="job-time">{timeAgo(j.posted_date || j.created_at)}</div>
              </div>
              <div className="job-line2">
                <div className="job-meta-left">
                  <span style={{ color: "var(--cyan)" }}>[{j.company}]</span>
                  <span>{j.location || "Remote"}</span>
                </div>
                <div className="job-meta-right">
                  {j.matched_skills.length > 0 ? (
                    j.matched_skills.join(" · ")
                  ) : (
                    <span style={{ color: "var(--muted2)" }}>—</span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
