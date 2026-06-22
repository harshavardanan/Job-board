"use client";
import { useState } from "react";

interface Company {
  id: string;
  name: string;
  url: string;
  total_open: number;
  new_count: number;
}

interface JobListProps {
  companies: Company[];
  onRefresh: () => void;
  settingsReady: boolean;
}

export default function JobList({ companies, onRefresh, settingsReady }: JobListProps) {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setUrl("");
      setName("");
      onRefresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(id: string) {
    await fetch("/api/companies", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    onRefresh();
  }

  return (
    <div className="panel panel-left">
      <div className="panel-header">My Company List</div>

      {!settingsReady ? (
        <div className="add-url-form">
          <div className="settings-gate-msg">Configure settings first →</div>
        </div>
      ) : (
        <form className="add-url-form" onSubmit={handleAdd}>
          <input
            type="text"
            placeholder="Career page URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoComplete="off"
          />
          <input
            type="text"
            placeholder="Name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? "..." : "Add"}
          </button>
          {error && <div className="form-msg">{error}</div>}
        </form>
      )}

      <div className="company-list">
        {companies.length === 0 && (
          <div className="empty-row">No companies tracked yet.</div>
        )}
        {companies.map((c) => (
          <div className="company-row" key={c.id}>
            <div className="company-info">
              <a className="company-name" href={c.url} target="_blank" rel="noreferrer">
                {c.name}
              </a>
              <span className="company-meta">
                {c.total_open} open
                {c.new_count > 0 && (
                  <span className="new-badge">+{c.new_count}</span>
                )}
              </span>
            </div>
            <button
              className="company-remove"
              onClick={() => handleRemove(c.id)}
              title="Remove"
            >✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
