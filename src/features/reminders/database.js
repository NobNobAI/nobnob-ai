import "server-only";
import pg from "pg";

export const DEVICE_COOKIE = "nobnob-reminder-device";
let pool;

export function remindersConfigured() {
  return !!(process.env.REMINDER_DATABASE_URL && process.env.WEB_PUSH_PUBLIC_KEY &&
    process.env.WEB_PUSH_PRIVATE_KEY && process.env.WEB_PUSH_SUBJECT);
}

export async function reminderQuery(statement, values) {
  if (!pool) {
    const url = new URL(process.env.REMINDER_DATABASE_URL);
    if (!/^nobnob_reminder_backend(?:\.[a-z0-9]+)?$/i.test(url.username) ||
        !["postgresql:", "postgres:"].includes(url.protocol)) {
      throw new Error("Invalid reminder database role");
    }
    for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);
    const tiktokUrl = process.env.TIKTOK_DATABASE_URL ?? "";
    const sameHost = URL.canParse(tiktokUrl) && new URL(tiktokUrl).hostname === url.hostname;
    const ca = (process.env.REMINDER_DATABASE_CA || process.env.SUPABASE_DATABASE_CA ||
      (sameHost ? process.env.TIKTOK_DATABASE_CA : undefined))?.replaceAll("\\n", "\n");
    pool = new pg.Pool({
      connectionString: url.href,
      ssl: { rejectUnauthorized: true, ...(ca && { ca }) },
      connectionTimeoutMillis: 4000,
      statement_timeout: 6000,
      max: 2,
    });
  }
  return (await pool.query(statement, values)).rows;
}

export async function disableDevice(userId, deviceId, all = false) {
  if (!remindersConfigured()) return;
  await reminderQuery("select nobnob_reminders.disable($1,$2,$3)", [userId, deviceId, all]);
}
