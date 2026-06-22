"use client";

import { useState } from "react";

interface Posting {
  id: string;
  title: string;
  company: string;
  location: string;
  posted_date: string;
  first_seen_at: string;
  url: string;
  score: number | null;
  matched_skills: string[];
  matched_role: string | null;
}

interface JobResultsProps {
  postings: Posting[];
  roleFilter: string;
  onSync: () => void;
  syncing: boolean;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function JobResults({ postings, roleFilter, onSync, syncing }: JobResultsProps) {
  const [tab, setTab] = useState<"latest" | "all">("latest");
  const [search, setSearch] = useState("");

  const filter = (search || roleFilter).trim().toLowerCase();
  let filtered = filter
    ? postings.filter((p) =>
        p.title.toLowerCase().includes(filter) ||
        p.company.toLowerCase().includes(filter) ||
        p.location.toLowerCase().includes(filter)
      )
    : postings;

  if (tab === "latest") {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    filtered = filtered.filter((p) => {
      // Filter by when WE first discovered the job, not when the company posted it
      const ts = p.first_seen_at ? new Date(p.first_seen_at).getTime() : 0;
      return !isNaN(ts) && ts > 0 ? ts >= dayAgo : true;
    });
  }

  // Sort: always show newest first by default
  filtered.sort((a, b) => {
    const timeA = a.posted_date ? new Date(a.posted_date).getTime() : 0;
    const timeB = b.posted_date ? new Date(b.posted_date).getTime() : 0;
    return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
  });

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
        <button className="btn primary" onClick={onSync} disabled={syncing}>
          {syncing ? "SYNCING..." : "SYNC NOW"}
        </button>
      </div>

      <div className="jobs-list">
        {filtered.length === 0 ? (
          <div className="empty-row">No roles found.</div>
        ) : (
          filtered.map((p) => (
            <div className="job-row" key={p.id}>
              <div className="job-line1">
                <div className="job-title">
                  <span className={`score-tag ${p.score === null || p.score < 40 ? "lo" : p.score < 70 ? "mid" : ""}`}>
                    [{p.score ? `${p.score}%` : "NEW"}]
                    {p.score !== null && p.score >= 85 && " 🔥"}
                  </span>{" "}
                  {p.url
                    ? <a href={p.url} target="_blank" rel="noreferrer">{p.title}</a>
                    : p.title}
                </div>
                <div className="job-time">{timeAgo(p.posted_date)}</div>
              </div>
              <div className="job-line2">
                <div className="job-meta-left">
                  <span style={{ color: "var(--cyan)" }}>[{p.company}]</span>
                  <span>{p.location || "Remote"}</span>
                </div>
                <div className="job-meta-right">
                  {p.matched_skills.length > 0
                    ? p.matched_skills.join(" · ")
                    : <span style={{ color: "var(--muted2)" }}>—</span>}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
