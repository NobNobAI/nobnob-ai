import { ApiError } from "../../lib/api/errors.js";
export const REQUIRED_SCOPES = ["user.info.basic", "video.list"];
export function unavailable() {
  return new ApiError(503, "TIKTOK_UNAVAILABLE", "Koneksi TikTok belum tersedia. Silakan coba lagi nanti.");
}
export function getTikTokConfig(env = process.env) {
  const databaseUrl = env.TIKTOK_DATABASE_URL;
  const key = env.TIKTOK_TOKEN_ENCRYPTION_KEY;
  if (!databaseUrl || !key || !env.TIKTOK_CLIENT_KEY || !env.TIKTOK_CLIENT_SECRET || !env.TIKTOK_REDIRECT_URI) throw unavailable();
  try {
    const db = new URL(databaseUrl), callback = new URL(env.TIKTOK_REDIRECT_URI);
    if (!["postgres:", "postgresql:"].includes(db.protocol) || db.username.split(".")[0] !== "nobnob_tiktok_backend" ||
      callback.protocol !== "https:" || callback.username || callback.password || callback.search || callback.hash ||
      callback.pathname !== "/api/accounts/tiktok/callback" ||
      !/^[A-Za-z0-9+/]{43}=$/.test(key) || Buffer.from(key, "base64").length !== 32) throw Error();
    return { databaseUrl, databaseCa: (env.TIKTOK_DATABASE_CA || env.SUPABASE_DATABASE_CA)?.replace(/\\n/g, "\n"),
      key, clientKey: env.TIKTOK_CLIENT_KEY, clientSecret: env.TIKTOK_CLIENT_SECRET,
      redirectUri: callback.href, origin: callback.origin };
  } catch { throw unavailable(); }
}
