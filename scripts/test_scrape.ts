import { scrapeJobs } from "../src/lib/scraper";

async function main() {
  console.log("Starting test scrape...");
  const jobs = await scrapeJobs("https://careers.tripadvisor.com/jobs", {
    preferred_regions: ["UK"],
    date_posted: "any",
    seniority: [],
  });
  console.log("Extracted jobs:");
  console.log(JSON.stringify(jobs, null, 2));
}

main().catch(console.error);
