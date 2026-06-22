import { Resend } from "resend";
import type { MatchedPosting } from "./processPostings";

export async function sendMatchEmail(jobs: MatchedPosting[]) {
  if (jobs.length === 0) return;

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.ALERT_EMAIL_TO;
  const from = process.env.ALERT_EMAIL_FROM || "onboarding@resend.dev";

  if (!apiKey || !to) {
    console.error(
      "[email] RESEND_API_KEY or ALERT_EMAIL_TO not set — email NOT sent. " +
      `Would have sent ${jobs.length} match(es).`
    );
    return;
  }

  const resend = new Resend(apiKey);

  const html = `
    <h2>Found ${jobs.length} new high-match job(s)</h2>
    <ul>
      ${jobs.map(j => `
        <li style="margin-bottom: 10px;">
          <strong>${j.title}</strong> at ${j.company} — Score: ${j.score}%<br/>
          <em>${j.location}</em><br/>
          ${j.url ? `<a href="${j.url}">View Job</a>` : "No URL provided"}
        </li>
      `).join("")}
    </ul>
  `;

  const { data, error } = await resend.emails.send({
    from,
    to: [to],
    subject: `🔔 ${jobs.length} New Job Match${jobs.length !== 1 ? "es" : ""} Found`,
    html,
  });

  if (error) {
    console.error("[email] Resend send failed:", error);
    throw error;
  }

  console.log("[email] sent:", data?.id);
}