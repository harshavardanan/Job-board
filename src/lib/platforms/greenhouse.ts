import type { Posting } from "../types";

export async function fetchGreenhouse(sourceUrl: string): Promise<Posting[]> {
  const parsed = new URL(sourceUrl);
  // URL shape: boards.greenhouse.io/{org}/jobs or boards.greenhouse.io/{org}
  const org = parsed.pathname.split("/").filter(Boolean)[0];
  if (!org) throw new Error(`Could not parse Greenhouse org from URL: ${sourceUrl}`);

  const department = parsed.searchParams.get("department") || "";

  let apiUrl = `https://boards-api.greenhouse.io/v1/boards/${org}/jobs?content=true`;
  if (department) apiUrl += `&department_name=${encodeURIComponent(department)}`;

  const res = await fetch(apiUrl, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Greenhouse API ${res.status}: ${res.statusText}`);
  const data = await res.json();

  const locationFilter = parsed.searchParams.get("location") || "";
  let jobs: Record<string, unknown>[] = data.jobs ?? [];

  if (locationFilter) {
    jobs = jobs.filter((j) => {
      const loc = (j.location as Record<string, string>)?.name ?? "";
      return loc.toLowerCase().includes(locationFilter.toLowerCase());
    });
  }

  return jobs.map((job) => {
    const loc = job.location as Record<string, string> | null;
    return {
      id: String(job.id ?? ""),
      title: String(job.title ?? ""),
      location: String(loc?.name ?? ""),
      url: String(job.absolute_url ?? `https://boards.greenhouse.io/${org}/jobs/${job.id}`),
      postedDate: String(job.updated_at ?? ""),
      description: String((job.content ?? job.title ?? "")).replace(/<[^>]*>/g, "").slice(0, 2000),
    };
  });
}
