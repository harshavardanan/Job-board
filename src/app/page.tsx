"use client";
import { useState, useEffect, useCallback } from "react";
import JobList from "./components/JobList";
import JobResults from "./components/JobResults";
import SettingsPanel from "./components/SettingsPanel";
import StatusBox from "./components/StatusBox";

interface Company {
  id: string; name: string; url: string;
  total_open: number; new_count: number;
}

interface Posting {
  id: string; title: string; company: string; location: string;
  posted_date: string; first_seen_at: string; url: string; score: number | null;
  matched_skills: string[]; matched_role: string | null;
}

export default function Page() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [postings, setPostings] = useState<Posting[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const fetchCompanies = useCallback(async () => {
    const res = await fetch("/api/companies");
    const data = await res.json();
    setCompanies(Array.isArray(data) ? data : []);
  }, []);

  const fetchPostings = useCallback(async () => {
    const res = await fetch("/api/results");
    const data = await res.json();
    setPostings(Array.isArray(data) ? data : []);
  }, []);

  const refresh = useCallback(() => {
    fetchCompanies();
    fetchPostings();
  }, [fetchCompanies, fetchPostings]);

  async function handleSync() {
    setSyncing(true);
    try {
      await fetch("/api/sync", { method: "POST" });
      await refresh();
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="shell">
      <JobList companies={companies} onRefresh={refresh} settingsReady={settingsSaved} />
      <JobResults postings={postings} roleFilter="" onSync={handleSync} syncing={syncing} />
      <div className="right-col">
        <SettingsPanel onSettingsSaved={setSettingsSaved} />
        <StatusBox syncing={syncing} />
      </div>
    </div>
  );
}
