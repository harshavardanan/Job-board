"use client";
import { useState } from "react";

interface Profile {
  target_roles: string[];
  core_skills: string[];
  exclude_if: string[];
}

function TagList({
  label,
  items,
  onChange,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const [input, setInput] = useState("");

  function add() {
    const v = input.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setInput("");
  }

  return (
    <div className="tag-group">
      <div className="tag-group-label">{label}</div>
      <div className="tag-chips">
        {items.map((item) => (
          <span className="chip" key={item}>
            {item}
            <button onClick={() => onChange(items.filter((i) => i !== item))}>✕</button>
          </span>
        ))}
        <input
          type="text"
          className="chip-input"
          placeholder="add..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
        />
      </div>
    </div>
  );
}

export default function CVParser() {
  const [cv, setCv] = useState("");
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleParse() {
    if (!cv.trim()) return;
    setParsing(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/parse-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cv }),
      });
      const data = await res.json();
      if (!res.ok) { setErr(data.error || "Parse failed"); return; }
      setProfile(data);
    } finally {
      setParsing(false);
    }
  }

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) { setErr(data.error || "Save failed"); return; }
      setMsg("Profile saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel panel-cv">
      <div className="panel-header">CV → Keywords</div>
      <div className="cv-body">
        <textarea
          className="cv-textarea"
          placeholder="Paste your CV text here..."
          value={cv}
          onChange={(e) => setCv(e.target.value)}
          rows={6}
        />
        <button className="btn primary" onClick={handleParse} disabled={parsing || !cv.trim()}>
          {parsing ? "Parsing..." : "Extract Keywords"}
        </button>

        {err && <div className="form-msg">{err}</div>}

        {profile && (
          <div className="cv-results">
            <TagList
              label="Target roles"
              items={profile.target_roles}
              onChange={(v) => setProfile({ ...profile, target_roles: v })}
            />
            <TagList
              label="Core skills"
              items={profile.core_skills}
              onChange={(v) => setProfile({ ...profile, core_skills: v })}
            />
            <TagList
              label="Exclude if"
              items={profile.exclude_if}
              onChange={(v) => setProfile({ ...profile, exclude_if: v })}
            />
            <button
              className="btn primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
            {msg && <div className="form-success">{msg}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
