import type { Posting } from "../types";
import { v4 as uuidv4 } from "uuid";

export async function fetchOracle(sourceUrl: string): Promise<Posting[]> {
  const parsed = new URL(sourceUrl);
  const domain = parsed.hostname; // e.g. jpmc.fa.oraclecloud.com
  const pathParts = parsed.pathname.split("/").filter(Boolean);

  // path: /hcmUI/CandidateExperience/en/sites/{site_number}/jobs
  const sitesIdx = pathParts.indexOf("sites");
  const siteNumber = sitesIdx !== -1 ? pathParts[sitesIdx + 1] : "CX_1001";

  // Carry through query filters the user baked into the URL
  const keyword = parsed.searchParams.get("keyword") || "";
  const locationId = parsed.searchParams.get("locationId") || "";

  const finderParts = [`siteNumber=${siteNumber}`];
  if (keyword) finderParts.push(`keyword=${keyword}`);
  if (locationId) finderParts.push(`locationId=${locationId}`);

  const apiBase = `https://${domain}/hcmRestApi/resources/latest/recruitingCEJobRequisitions`;
  const jobs: Posting[] = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const params = new URLSearchParams({
      onlyData: "true",
      expand: "requisitionList.workLocation,requisitionList.otherWorkLocations,requisitionList.shortDescriptionStr",
      finder: `findReqs;${finderParts.join(",")}`,
      limit: String(limit),
      offset: String(offset),
    });

    const res = await fetch(`${apiBase}?${params}`, {
      headers: {
        "ora-irc-cx-userid": uuidv4(),
        "ora-irc-language": "en",
        "content-type": "application/vnd.oracle.adf.resourceitem+json;charset=utf-8",
        "accept": "application/json",
      },
    });

    if (!res.ok) throw new Error(`Oracle API ${res.status}: ${res.statusText}`);
    const data = await res.json();
    const items = data.items ?? [];
    if (!items.length) break;

    const requisitions: Record<string, unknown>[] = items[0]?.requisitionList ?? [];
    if (!requisitions.length) break;

    for (const job of requisitions) {
      const id = String(job.Id ?? "");
      jobs.push({
        id: id || String(job.RequisitionNumber ?? `oracle-${offset}`),
        title: String(job.Title ?? ""),
        location: String(job.PrimaryLocation ?? ""),
        url: `https://${domain}/hcmUI/CandidateExperience/en/sites/${siteNumber}/job/${id}`,
        postedDate: String(job.PostedDate ?? ""),
        description: String(
          (job.ShortDescriptionStr ?? job.ExternalDescriptionStr ?? job.Title ?? "")
        ).slice(0, 2000),
      });
    }

    const total = items[0]?.TotalJobsCount ?? jobs.length;
    offset += requisitions.length;
    if (offset >= total || requisitions.length < limit) break;
  }

  return jobs;
}
