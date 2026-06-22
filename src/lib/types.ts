export interface Posting {
  id: string;
  title: string;
  location: string;
  url: string;
  postedDate: string;
  description: string;
}

export interface Profile {
  target_roles: string[];
  core_skills: string[];
  exclude_if: string[];
}

export interface ScoreResult {
  score: number;
  matchedRole: string | null;
  matchedSkills: string[];
}
