import type { Posting } from "../types";

export async function fetchWorkday(sourceUrl: string): Promise<Posting[]> {
  const parsed = new URL(sourceUrl);
  const host = parsed.hostname; // e.g. barclays.wd3.myworkdayjobs.com
  const tenant = host.split(".")[0]; // e.g. barclays
  const pathParts = parsed.pathname.split("/").filter(Boolean);
  // path: /{locale}/{site}/jobs  — take last non-"jobs" segment as site
  const site = pathParts.filter((p) => p !== "jobs").pop() ?? "External";
  const searchText =
    parsed.searchParams.get("q") || parsed.searchParams.get("keyword") || "";
  const locationIds = parsed.searchParams.getAll("locations");
  const appliedFacets: Record<string, string[]> = {};
  if (locationIds.length > 0) appliedFacets["locations"] = locationIds;

  const apiUrl = `https://${host}/wday/cxs/${tenant}/${site}/jobs`;
  const jobs: Posting[] = [];
  let offset = 0;
  const limit = 20;

  while (true) {
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ appliedFacets, limit, offset, searchText }),
    });

    if (!res.ok)
      throw new Error(`Workday API ${res.status}: ${res.statusText}`);
    const data = await res.json();
    const postings: Record<string, unknown>[] = data.jobPostings ?? [];
    if (!postings.length) break;

    for (const j of postings) {
      const externalPath = String(j.externalPath ?? "");
      jobs.push({
        id:
          externalPath ||
          String(
            (j.bulletFields as string[] | undefined)?.[0] ??
              j.title ??
              `wd-${offset}`,
          ),
        title: String(j.title ?? ""),
        location: String(j.locationsText ?? ""),
        url: externalPath
          ? `https://${host}${externalPath}`
          : `https://${host}`,
        postedDate: String(j.postedOn ?? ""),
        description: String(j.title ?? ""),
      });
    }

    if (postings.length < limit) break;
    offset += limit;
    if (offset > 500) break; // safety cap
  }

  return jobs;
}
