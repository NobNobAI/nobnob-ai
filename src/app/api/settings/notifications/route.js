import { connection } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/requireUser";
import { ApiError, failure, readJson, success, verifyOrigin } from "@/lib/api/errors";
import {
  DEVICE_COOKIE, disableDevice, reminderQuery, remindersConfigured,
} from "@/features/reminders/database";
import { startPendingReminders, startRemindersAfterResponse } from "@/features/reminders/start";
import { pushSubscriptionSchema } from "@/features/reminders/subscription";

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enable"), subscription: pushSubscriptionSchema }).strict(),
  z.object({ action: z.enum(["disable", "retry"]) }).strict(),
]);
const deviceCookie = (value, maxAge) =>
  DEVICE_COOKIE + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge;

export async function GET(request) {
  await connection();
  try {
    const { user } = await requireUser();
    if (!remindersConfigured()) return success({ available: false });
    const parsed = z.uuid().safeParse(request.cookies.get(DEVICE_COOKIE)?.value);
    const [row] = await reminderQuery("select nobnob_reminders.settings($1,$2) as data",
      [user.id, parsed.success ? parsed.data : null]);
    return success({ ...row.data, available: true, publicKey: process.env.WEB_PUSH_PUBLIC_KEY });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request) {
  try {
    verifyOrigin(request);
    const { user } = await requireUser();
    if (!remindersConfigured()) {
      throw new ApiError(503, "REMINDERS_UNAVAILABLE", "Pengingat unggah belum tersedia.");
    }
    const parsed = input.parse(await readJson(request));
    if (parsed.action === "disable") {
      await disableDevice(user.id, null, true);
      const result = success({ enabled: false });
      result.headers.append("Set-Cookie", deviceCookie("", 0));
      return result;
    }
    if (parsed.action === "retry") {
      try {
        await startPendingReminders(user.id);
      } catch {
        throw new ApiError(503, "REMINDER_START_FAILED", "Pengingat belum dapat dijadwalkan. Silakan coba lagi.");
      }
      return success({ enabled: true });
    }
    const [row] = await reminderQuery("select nobnob_reminders.enable($1,$2) as id",
      [user.id, JSON.stringify(parsed.subscription)]);
    startRemindersAfterResponse(user.id);
    const result = success({ enabled: true });
    result.headers.append("Set-Cookie", deviceCookie(row.id, 60 * 60 * 24 * 365));
    return result;
  } catch (error) {
    return failure(error);
  }
}
