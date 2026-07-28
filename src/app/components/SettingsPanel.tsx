"use client";
import { useState, useEffect } from "react";

export default function SettingsPanel() {
  const [cvKeywords, setCvKeywords] = useState<string[]>([]);
  const [threshold, setThreshold] = useState(70);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        setCvKeywords(Array.isArray(data.cv_keywords) ? data.cv_keywords : []);
        setThreshold(typeof data.email_threshold === "number" ? data.email_threshold : 70);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  async function handleSaveThreshold() {
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email_threshold: threshold }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Save failed");
        return;
      }
      setMsg("Saved ✓");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      setMsg("Uploading CV...");
      const res = await fetch("/api/cv/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setCvKeywords(data.keywords || []);
      setMsg("✓ CV saved — new jobs will now be scored against it.");
    } catch (err: any) {
      setMsg("Error uploading CV: " + err.message);
    }
  }

  if (!loaded) {
    return (
      <div className="panel panel-settings">
        <div className="panel-header">Settings</div>
      </div>
    );
  }

  return (
    <div className="panel panel-settings">
      <div className="panel-header">Settings</div>

      <div className="settings-body">
        {/* CV Upload */}
        <div className="settings-section">
          <div className="settings-section-title">Your CV</div>
          <div className="settings-field">
            <label className="settings-label" style={{ marginBottom: 4 }}>
              Upload your resume (PDF). Jobs are scored against this by Gemini.
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={handleUpload}
              style={{
                background: "var(--bg3)",
                border: "1px dashed var(--muted)",
                padding: "8px",
                color: "var(--text)",
                cursor: "pointer",
                fontSize: "10px",
                marginBottom: cvKeywords.length > 0 ? "10px" : "0",
              }}
            />

            {cvKeywords.length > 0 && (
              <div>
                <label className="settings-label" style={{ marginBottom: 4 }}>
                  Extracted CV Keywords
                </label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {cvKeywords.map((k, i) => (
                    <span
                      key={i}
                      style={{
                        background: "var(--bg)",
                        border: "1px solid var(--border)",
                        padding: "2px 6px",
                        fontSize: "9px",
                        borderRadius: "2px",
                        color: "var(--cyan)",
                      }}
                    >
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Email threshold */}
        <div className="settings-section" style={{ borderBottom: "none" }}>
          <div className="settings-section-title">Email Alerts</div>
          <div className="settings-field">
            <label className="settings-label">
              Email me when a job scores at or above this match %
            </label>
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <input
                type="number"
                min={0}
                max={100}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="settings-select"
                style={{ width: "80px", cursor: "text" }}
              />
              <button className="btn primary" onClick={handleSaveThreshold} disabled={saving}>
                {saving ? "saving..." : "save"}
              </button>
            </div>
          </div>
        </div>

        {msg && (
          <div className="settings-msg-area">
            <div className={msg.includes("✓") ? "form-success" : "form-msg"}>{msg}</div>
          </div>
        )}
      </div>
    </div>
  );
}
