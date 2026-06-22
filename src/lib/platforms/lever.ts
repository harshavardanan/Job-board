import type { Posting } from "../types";

export async function fetchLever(sourceUrl: string): Promise<Posting[]> {
  const parsed = new URL(sourceUrl);
  // URL shape: jobs.lever.co/{org}
  const org = parsed.pathname.split("/").filter(Boolean)[0];
  if (!org) throw new Error(`Could not parse Lever org from URL: ${sourceUrl}`);

  const res = await fetch(`https://api.lever.co/v0/postings/${org}?mode=json`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Lever API ${res.status}: ${res.statusText}`);
  const jobs: Record<string, unknown>[] = await res.json();

  const locationFilter = parsed.searchParams.get("location") || "";
  const teamFilter = parsed.searchParams.get("team") || "";

  let filtered = jobs;
  if (locationFilter) {
    filtered = filtered.filter((j) =>
      String(j.workplaceType ?? (j.categories as Record<string, string>)?.location ?? "")
        .toLowerCase().includes(locationFilter.toLowerCase())
    );
  }
  if (teamFilter) {
    filtered = filtered.filter((j) =>
      String((j.categories as Record<string, string>)?.team ?? "")
        .toLowerCase().includes(teamFilter.toLowerCase())
    );
  }

  return filtered.map((job) => {
    const cats = job.categories as Record<string, string> | null;
    return {
      id: String(job.id ?? ""),
      title: String(job.text ?? ""),
      location: String(cats?.location ?? cats?.allLocations ?? ""),
      url: String(job.hostedUrl ?? `https://jobs.lever.co/${org}/${job.id}`),
      postedDate: job.createdAt ? new Date(Number(job.createdAt)).toISOString() : "",
      description: String((job.descriptionPlain ?? job.description ?? job.text ?? "")).slice(0, 2000),
    };
  });
}
