import type { Posting } from "../types";

export async function fetchAshby(sourceUrl: string): Promise<Posting[]> {
  const parsed = new URL(sourceUrl);
  // URL shape: jobs.ashbyhq.com/{org}
  const org = parsed.pathname.split("/").filter(Boolean)[0];
  if (!org) throw new Error(`Could not parse Ashby org from URL: ${sourceUrl}`);

  const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${org}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Ashby API ${res.status}: ${res.statusText}`);
  const data = await res.json();

  const locationFilter = parsed.searchParams.get("location") || "";
  const teamFilter = parsed.searchParams.get("department") || parsed.searchParams.get("team") || "";

  let jobs: Record<string, unknown>[] = data.jobs ?? [];

  // Client-side filter by location if the user baked one into the URL
  if (locationFilter) {
    jobs = jobs.filter((j) =>
      String(j.location ?? "").toLowerCase().includes(locationFilter.toLowerCase())
    );
  }
  if (teamFilter) {
    jobs = jobs.filter((j) =>
      String(j.department ?? j.team ?? "").toLowerCase().includes(teamFilter.toLowerCase())
    );
  }

  return jobs.map((job) => ({
    id: String(job.id ?? job.jobUrl ?? job.title ?? ""),
    title: String(job.title ?? ""),
    location: String(job.location ?? ""),
    url: String(job.jobUrl ?? `https://jobs.ashbyhq.com/${org}/${job.id}`),
    postedDate: String(job.publishedAt ?? ""),
    description: String((job.descriptionPlain ?? job.description ?? job.title ?? "")).slice(0, 2000),
  }));
}
