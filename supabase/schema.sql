create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null unique,
  platform_type text not null default 'scrape',
  created_at timestamptz default now()
);

create table seen_postings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade,
  posting_id text not null,
  title text,
  location text,
  url text,
  posted_date timestamptz,
  first_seen_at timestamptz default now(),
  status text not null default 'open',
  closed_at timestamptz,
  unique(company_id, posting_id)
);

create table match_log (
  id uuid primary key default gen_random_uuid(),
  posting_id uuid references seen_postings(id) on delete cascade,
  score numeric not null,
  matched_role text,
  matched_skills text[] default '{}',
  alerted boolean default false,
  created_at timestamptz default now()
);

create table profile (
  id int primary key default 1,
  target_roles text[] not null default '{}',
  core_skills text[] not null default '{}',
  exclude_if text[] not null default '{}'
);

create table meta (
  key text primary key,
  value text
);

-- Default profile
insert into profile (id, target_roles, core_skills, exclude_if) values (
  1,
  array['Software Engineer', 'Associate Software Engineer', 'Full Stack Developer', 'SE II', 'SE III'],
  array['React', 'TypeScript', 'Node.js', 'MongoDB', 'AWS', 'Azure', 'Spring Boot', 'MySQL'],
  array['SC clearance', 'security clearance required', 'AVP', '10+ years']
) on conflict (id) do nothing;
