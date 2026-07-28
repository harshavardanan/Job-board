export interface Job {
  id: string;
  company_id: string | null;
  company: string;
  title: string;
  location: string;
  url: string;
  description: string;
  posted_date: string | null;
  created_at: string;
  score: number | null;
  matched_skills: string[];
  score_reasoning: string | null;
  scored_at: string | null;
  emailed: boolean;
}

export interface JobScoreResult {
  id: string;
  score: number;
  matchedSkills: string[];
  reasoning: string;
}

export type ApplicationStatus = "applied" | "under_review" | "interview" | "offer" | "rejected";

export interface Application {
  id: string;
  job_id: string | null;
  company: string;
  title: string;
  status: ApplicationStatus;
  applied_date: string | null;
  last_update_at: string;
  notes: string | null;
  created_at: string;
  rejected_at: string | null;
}
