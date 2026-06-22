import type { Posting } from "../types";

const GS_GRAPHQL = "https://api-higher.gs.com/gateway/api/v1/graphql";

export async function fetchGoldman(sourceUrl: string): Promise<Posting[]> {
  const parsed = new URL(sourceUrl);

  // Parse filters from the URL Goldman exposes: ?EXPERIENCE_LEVEL=Analyst|Associate&JOB_FUNCTION=Software%20Engineering&LOCATION=London|Birmingham
  const experienceLevels = (parsed.searchParams.get("EXPERIENCE_LEVEL") || "").split("|").filter(Boolean);
  const jobFunctions = (parsed.searchParams.get("JOB_FUNCTION") || "").split("|").filter(Boolean);
  const locations = (parsed.searchParams.get("LOCATION") || "").split("|").filter(Boolean);

  const query = `
    query SearchJobs($input: JobSearchInput!) {
      jobSearch(input: $input) {
        total
        jobs {
          id
          title
          location { city country }
          division { name }
          datePosted
          url
          description
        }
      }
    }
  `;

  const variables: Record<string, unknown> = {
    input: {
      from: 0,
      size: 200,
      ...(experienceLevels.length > 0 && { experienceLevels }),
      ...(jobFunctions.length > 0 && { divisions: jobFunctions }),
      ...(locations.length > 0 && { locations }),
    },
  };

  const res = await fetch(GS_GRAPHQL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Origin": "https://higher.gs.com",
      "Referer": "https://higher.gs.com/",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) throw new Error(`Goldman GraphQL ${res.status}: ${res.statusText}`);
  const data = await res.json();
  const rawJobs: Record<string, unknown>[] = data?.data?.jobSearch?.jobs ?? [];

  return rawJobs.map((job) => {
    const loc = job.location as Record<string, string> | null;
    return {
      id: String(job.id ?? ""),
      title: String(job.title ?? ""),
      location: loc ? `${loc.city ?? ""}, ${loc.country ?? ""}`.replace(/^,\s*|,\s*$/, "") : "",
      url: String(job.url ?? `https://higher.gs.com/jobs/${job.id}`),
      postedDate: String(job.datePosted ?? ""),
      description: String((job.description ?? (job.division as Record<string, unknown>)?.name ?? job.title ?? "")).slice(0, 2000),
    };
  });
}
