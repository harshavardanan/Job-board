create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete set null,
  title text not null,
  location text,
  url text,
  description text,
  posted_date timestamptz,
  created_at timestamptz default now(),
  score numeric,
  matched_skills text[] default '{}',
  score_reasoning text,
  scored_at timestamptz,
  emailed boolean not null default false
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references jobs(id) on delete set null,
  company text not null,
  title text not null,
  status text not null default 'applied'
    check (status in ('applied', 'under_review', 'interview', 'offer', 'rejected')),
  applied_date timestamptz,
  last_update_at timestamptz default now(),
  notes text,
  created_at timestamptz default now(),
  rejected_at timestamptz
);
-- Rows with status = 'rejected' are auto-deleted 30 days after rejected_at
-- by cleanupOldRejections() (src/lib/cleanupApplications.ts), run alongside
-- the scoring pass in scripts/score.ts / the hourly GitHub Action.

create table meta (
  key text primary key,
  value text
);

-- meta keys used by the app:
--   user_cv            — full extracted CV text (set by /api/cv/upload)
--   user_cv_keywords    — JSON array of up to 15 CV keywords (set by /api/cv/upload)
--   email_threshold     — numeric score (as text) above which a job triggers an email alert, default '70'
--   last_scored_at      — ISO timestamp of the last scoring pass
