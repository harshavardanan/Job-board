"use client";
import { useState, useEffect, useCallback } from "react";
import JobList from "./components/JobList";
import JobResults from "./components/JobResults";
import ApplicationsList from "./components/ApplicationsList";
import SettingsPanel from "./components/SettingsPanel";
import StatusBox from "./components/StatusBox";
import type { Job, Application } from "@/lib/types";

interface Company {
  id: string;
  name: string;
}

type MobileTab = "jobs" | "companies" | "settings";
type MainView = "jobs" | "applications";

export default function Page() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [scoring, setScoring] = useState(false);
  const [appsLoading, setAppsLoading] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("jobs");
  const [mainView, setMainView] = useState<MainView>("jobs");

  const fetchCompanies = useCallback(async () => {
    const res = await fetch("/api/companies");
    const data = await res.json();
    setCompanies(Array.isArray(data) ? data : []);
  }, []);

  const fetchJobs = useCallback(async () => {
    const res = await fetch("/api/jobs");
    const data = await res.json();
    setJobs(Array.isArray(data) ? data : []);
  }, []);

  const fetchApplications = useCallback(async () => {
    setAppsLoading(true);
    try {
      const res = await fetch("/api/applications");
      const data = await res.json();
      setApplications(Array.isArray(data) ? data : []);
    } finally {
      setAppsLoading(false);
    }
  }, []);

  const handleScore = useCallback(async () => {
    setScoring(true);
    try {
      await fetch("/api/score", { method: "POST" });
      await fetchJobs();
    } finally {
      setScoring(false);
    }
  }, [fetchJobs]);

  useEffect(() => {
    fetchCompanies();
    fetchApplications();
    handleScore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="shell" data-tab={mobileTab}>
      <div className="mobile-tabs">
        <button
          className={mobileTab === "jobs" ? "active" : ""}
          onClick={() => setMobileTab("jobs")}
        >
          Jobs
        </button>
        <button
          className={mobileTab === "companies" ? "active" : ""}
          onClick={() => setMobileTab("companies")}
        >
          Companies
        </button>
        <button
          className={mobileTab === "settings" ? "active" : ""}
          onClick={() => setMobileTab("settings")}
        >
          Settings
        </button>
      </div>

      <div className="section-companies">
        <JobList companies={companies} onRefresh={fetchCompanies} />
      </div>

      <div className="section-jobs">
        <div className="main-nav">
          <button
            className={mainView === "jobs" ? "active" : ""}
            onClick={() => setMainView("jobs")}
          >
            Jobs
          </button>
          <button
            className={mainView === "applications" ? "active" : ""}
            onClick={() => setMainView("applications")}
          >
            Applications
          </button>
        </div>
        {mainView === "jobs" ? (
          <JobResults jobs={jobs} onScore={handleScore} scoring={scoring} />
        ) : (
          <ApplicationsList
            applications={applications}
            onRefresh={fetchApplications}
            refreshing={appsLoading}
          />
        )}
      </div>

      <div className="right-col section-settings">
        <SettingsPanel />
        <StatusBox active={scoring} />
      </div>
    </div>
  );
}
