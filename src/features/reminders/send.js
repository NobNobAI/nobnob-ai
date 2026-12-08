import "server-only";
import { randomUUID } from "node:crypto";
import { sendNotification } from "web-push";
import { reminderQuery } from "./database";
import { isPushEndpoint } from "./subscription";

export async function sendReminder(postId, version, kind) {
  const lease = randomUUID();
  const args = [postId, version, kind, lease];
  const devices = await reminderQuery("select * from nobnob_reminders.claim_delivery($1,$2,$3,$4)", args);
  const payload = JSON.stringify({
    title: kind === "advance" ? "Sebentar lagi waktunya unggah" : "Waktunya unggah",
    body: "Buka NobNob untuk melihat Post yang dijadwalkan.",
    postId, tag: version + "-" + kind,
  });
  let retry = false;
  for (let i = 0; i < devices.length; i += 8) {
    const results = await Promise.all(devices.slice(i, i + 8).map(async ({ device_id: deviceId, subscription }) => {
      let result = "expired";
      if (isPushEndpoint(subscription.endpoint)) {
        try {
          await sendNotification(subscription, payload, {
            TTL: 60, timeout: 5000,
            vapidDetails: {
              subject: process.env.WEB_PUSH_SUBJECT,
              publicKey: process.env.WEB_PUSH_PUBLIC_KEY,
              privateKey: process.env.WEB_PUSH_PRIVATE_KEY,
            },
          });
          result = "sent";
        } catch (error) {
          result = [404, 410].includes(error.statusCode) ? "expired" : "retry";
        }
      }
      await reminderQuery("select nobnob_reminders.finish_delivery($1,$2,$3,$4,$5)",
        [version, deviceId, kind, lease, result]);
      return result === "retry";
    }));
    retry ||= results.some(Boolean);
  }
  return retry;
}
