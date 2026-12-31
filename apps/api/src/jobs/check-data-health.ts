/**
 * Emails the site owner when collected data goes missing or stops updating.
 *
 *   npm run -w @ratecoaster/api health:check            # print, send nothing
 *   npm run -w @ratecoaster/api health:check -- --send  # actually send
 *
 * Runs hourly. A new problem is sent straight away, an unresolved one is
 * repeated once a day, and a single message goes out when everything recovers.
 */
import { closeDb } from "@ratecoaster/db";
import { reconcileInterruptedRuns } from "../collectors/framework/run-lock.js";
import { decideHealthEmail } from "../lib/data-health-rules.js";
import {
  alertRecipients,
  getDataHealth,
  readAlertState,
  writeAlertState,
} from "../lib/data-health.js";
import { emailConfigured, sendDataHealthEmail } from "../lib/email.js";

async function main() {
  const send = process.argv.includes("--send");
  if (send) {
    for (const row of await reconcileInterruptedRuns()) {
      console.warn(`Closed interrupted ${row.collector} run`);
    }
  }
  const now = new Date();
  const issues = await getDataHealth(now);

  if (issues.length === 0) console.log("All collected data looks healthy.");
  for (const issue of issues) console.log(`  PROBLEM  ${issue.message}`);

  const decision = decideHealthEmail(issues, await readAlertState(), now);
  if (!decision) return;
  if (!send) {
    console.log(`\nWould send a "${decision}" email. Re-run with --send.`);
    return;
  }
  if (!emailConfigured()) {
    console.error("Email is not configured, so nobody was told. Set RESEND_API_KEY and EMAIL_FROM.");
    process.exitCode = 1;
    return;
  }

  const recipients = await alertRecipients();
  if (recipients.length === 0) {
    console.error("No recipient: set ADMIN_ALERT_EMAIL or grant an account admin access.");
    process.exitCode = 1;
    return;
  }

  let delivered = 0;
  for (const to of recipients) {
    const result = await sendDataHealthEmail(to, issues.map((issue) => issue.message));
    if (result.sent) delivered++;
    else console.error(`send failed: ${result.reason}`);
  }
  // Only remember what somebody was actually told.
  if (delivered > 0) {
    await writeAlertState({ keys: issues.map((issue) => issue.key), sentAt: now.toISOString() });
    console.log(`\nSent "${decision}" email to ${delivered} of ${recipients.length} recipients.`);
  } else {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
