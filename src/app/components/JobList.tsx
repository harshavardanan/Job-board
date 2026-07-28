"use client";
import { useState } from "react";

interface Company {
  id: string;
  name: string;
}

interface JobListProps {
  companies: Company[];
  onRefresh: () => void;
}

export default function JobList({ companies, onRefresh }: JobListProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }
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
      <div className="panel-header">Companies</div>

      <form className="add-url-form" onSubmit={handleAdd}>
        <input
          type="text"
          placeholder="Company name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="btn primary" disabled={loading}>
          {loading ? "..." : "Add"}
        </button>
        {error && <div className="form-msg">{error}</div>}
      </form>

      <div className="company-list">
        {companies.length === 0 && <div className="empty-row">No companies added yet.</div>}
        {companies.map((c) => (
          <div className="company-row" key={c.id}>
            <div className="company-info">
              <span className="company-name">{c.name}</span>
            </div>
            <button className="company-remove" onClick={() => handleRemove(c.id)} title="Remove">
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
