import "server-only";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { start } from "workflow/api";
import { reminderQuery, remindersConfigured } from "./database";
import { uploadReminder } from "./uploadReminder";

export async function startPendingReminders(userId) {
  if (!remindersConfigured()) return;
  const lease = randomUUID();
  for (;;) {
    const jobs = await reminderQuery("select * from nobnob_reminders.claim_jobs($1,$2)", [userId, lease]);
    if (!jobs.length) return;
    let failed = false;
    for (const { post_id: postId, version } of jobs) {
      let runId = null;
      try {
        ({ runId } = await start(uploadReminder, [postId, version]));
      } catch {
        failed = true;
      }
      await reminderQuery("select nobnob_reminders.finish_start($1,$2,$3,$4)", [postId, version, lease, runId]);
    }
    if (failed) throw new Error("Workflow pengingat belum dapat dimulai.");
  }
}

export function startRemindersAfterResponse(userId) {
  if (!remindersConfigured()) return;
  after(async () => {
    try {
      await startPendingReminders(userId);
    } catch {
      console.warn("Upload reminder workflow did not start");
    }
  });
}
