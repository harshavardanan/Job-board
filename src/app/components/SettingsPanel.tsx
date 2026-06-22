"use client";
import { useState, useEffect } from "react";

export interface ScrapePrefs {
  preferred_regions: string[];
  date_posted: string;
  seniority: string[];
  cv_keywords?: string[];
}

const DEFAULTS: ScrapePrefs = {
  preferred_regions: ["UK"],
  date_posted: "any",
  seniority: [],
};

const DATE_OPTIONS = [
  { value: "any", label: "Any time" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

const SENIORITY_OPTIONS = [
  { value: "intern", label: "Intern / Entry Level" },
  { value: "junior", label: "Junior (0–2 yrs)" },
  { value: "mid", label: "Mid-level (2–5 yrs)" },
  { value: "senior", label: "Senior (5+ yrs)" },
  { value: "lead", label: "Lead / Staff / Principal" },
  { value: "director", label: "Director / VP / C-Level" },
];

interface Props {
  onSettingsSaved: (saved: boolean) => void;
}

export default function SettingsPanel({ onSettingsSaved }: Props) {
  const [prefs, setPrefs] = useState<ScrapePrefs>(DEFAULTS);
  const [regionInput, setRegionInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        const loaded: ScrapePrefs = {
          preferred_regions: data.preferred_regions || [],
          date_posted: data.date_posted || "any",
          seniority: Array.isArray(data.seniority) ? data.seniority : [],
          cv_keywords: Array.isArray(data.cv_keywords) ? data.cv_keywords : [],
        };
        setPrefs(loaded);
        setLoaded(true);
        // If regions are set, settings are considered saved
        if (loaded.preferred_regions.length > 0) {
          onSettingsSaved(true);
        }
      })
      .catch(() => setLoaded(true));
  }, [onSettingsSaved]);

  function addRegion() {
    const v = regionInput.trim();
    if (v && !prefs.preferred_regions.includes(v)) {
      setPrefs((p) => ({ ...p, preferred_regions: [...p.preferred_regions, v] }));
    }
    setRegionInput("");
    setMsg("");
  }

  function removeRegion(r: string) {
    setPrefs((p) => ({
      ...p,
      preferred_regions: p.preferred_regions.filter((i) => i !== r),
    }));
    setMsg("");
  }

  async function handleSave() {
    if (prefs.preferred_regions.length === 0) {
      setMsg("Add at least one region");
      return;
    }
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      const data = await res.json();
      if (!res.ok) { setMsg(data.error || "Save failed"); return; }
      setMsg("Settings saved ✓");
      onSettingsSaved(true);
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <div className="panel panel-settings">
        <div className="panel-header">Settings</div>
      </div>
    );
  }

  const isConfigured = prefs.preferred_regions.length > 0;

  return (
    <div className="panel panel-settings">
      <div className="panel-header">
        Settings
        <button
          className="btn primary"
          onClick={handleSave}
          disabled={saving}
          style={{ padding: "2px 10px" }}
        >
          {saving ? "saving..." : "save"}
        </button>
      </div>

      <div className="settings-body">
        {!isConfigured && (
          <div className="settings-notice">
            Configure your preferences to start adding companies.
          </div>
        )}

        {/* Region */}
        <div className="settings-section">
          <div className="settings-section-title">Region</div>
          <div className="settings-field">
            <label className="settings-label">
              Preferred locations — jobs from other regions will be excluded
            </label>
            <div className="tag-chips">
              {prefs.preferred_regions.map((r) => (
                <span className="chip" key={r}>
                  {r}
                  <button onClick={() => removeRegion(r)}>✕</button>
                </span>
              ))}
              <input
                type="text"
                className="chip-input"
                placeholder="e.g. London, UK"
                value={regionInput}
                onChange={(e) => setRegionInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addRegion())}
              />
            </div>
          </div>
        </div>

        {/* Date Posted */}
        <div className="settings-section">
          <div className="settings-section-title">Date Posted</div>
          <div className="settings-field">
            <label className="settings-label">Only fetch jobs posted within</label>
            <select
              className="settings-select"
              value={prefs.date_posted}
              onChange={(e) => { setPrefs((p) => ({ ...p, date_posted: e.target.value })); setMsg(""); }}
            >
              {DATE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Seniority */}
        <div className="settings-section">
          <div className="settings-section-title">Seniority</div>
          <div className="settings-field">
            <label className="settings-label">Experience levels to look for</label>
            <div className="checkbox-group">
              {SENIORITY_OPTIONS.map((o) => (
                <label className="checkbox-item" key={o.value}>
                  <input
                    type="checkbox"
                    checked={prefs.seniority.includes(o.value)}
                    onChange={(e) => {
                      setPrefs((p) => ({
                        ...p,
                        seniority: e.target.checked
                          ? [...p.seniority, o.value]
                          : p.seniority.filter((s) => s !== o.value),
                      }));
                      setMsg("");
                    }}
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* CV Upload */}
        <div className="settings-section" style={{ borderBottom: "none", borderTop: "1px solid var(--border)" }}>
          <div className="settings-section-title">Drop Your CV</div>
          <div className="settings-field">
            <label className="settings-label" style={{ marginBottom: 4 }}>
              Upload your resume (PDF) to get precise AI match scores.
            </label>
            <input 
              type="file" 
              accept="application/pdf"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const fd = new FormData();
                fd.append("file", file);
                try {
                  setMsg("Uploading CV...");
                  const res = await fetch("/api/cv/upload", { method: "POST", body: fd });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Failed");
                  
                  setPrefs(p => ({ ...p, cv_keywords: data.keywords || [] }));
                  setMsg("✓ CV saved successfully! Jobs will now be scored against it.");
                } catch (err: any) {
                  setMsg("Error uploading CV: " + err.message);
                }
              }}
              style={{
                background: "var(--bg3)",
                border: "1px dashed var(--muted)",
                padding: "8px",
                color: "var(--text)",
                cursor: "pointer",
                fontSize: "10px",
                marginBottom: prefs.cv_keywords && prefs.cv_keywords.length > 0 ? "10px" : "0"
              }}
            />

            {prefs.cv_keywords && prefs.cv_keywords.length > 0 && (
              <div>
                <label className="settings-label" style={{ marginBottom: 4 }}>
                  Active CV Keywords
                </label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {prefs.cv_keywords.map((k, i) => (
                    <span key={i} style={{
                      background: "var(--bg)", border: "1px solid var(--border)", 
                      padding: "2px 6px", fontSize: "9px", borderRadius: "2px",
                      color: "var(--cyan)"
                    }}>
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {msg && (
          <div className="settings-msg-area">
            <div className={msg.includes("✓") ? "form-success" : "form-msg"}>
              {msg}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
