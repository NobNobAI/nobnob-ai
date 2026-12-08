import { RetryableError, sleep } from "workflow";

async function getSchedule(postId, version) {
  "use step";
  const { reminderQuery } = await import("./database");
  const [row] = await reminderQuery("select nobnob_reminders.get_schedule($1,$2) as scheduled_at", [postId, version]);
  return row.scheduled_at?.toISOString() ?? null;
}

async function deliver(postId, version, kind) {
  "use step";
  const { sendReminder } = await import("./send");
  if (await sendReminder(postId, version, kind)) {
    throw new RetryableError("Pengiriman pengingat belum selesai.", { retryAfter: "10s" });
  }
}

export async function uploadReminder(postId, version) {
  "use workflow";
  const scheduled = await getSchedule(postId, version);
  if (!scheduled) return;
  const due = Date.parse(scheduled);
  await sleep(new Date(due - 600000));
  try {
    await deliver(postId, version, "advance");
  } finally {
    await sleep(new Date(due));
    await deliver(postId, version, "due");
  }
}
