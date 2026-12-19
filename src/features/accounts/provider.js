import { ApiError } from "../../lib/api/errors.js";
import { REQUIRED_SCOPES } from "./config.js";
export class TikTokError extends ApiError {
  constructor(code = "TIKTOK_REQUEST_FAILED", permanent = false, retryable = false) {
    super(permanent ? 409 : retryable ? 503 : 502, code,
      permanent ? "Hubungkan kembali akun TikTok untuk melanjutkan." : "Data TikTok belum dapat diambil. Silakan coba lagi.");
    this.permanent = permanent; this.retryable = retryable;
  }
}
export const TIKTOK_VIDEO_BATCH_SIZE = 20;
const VIDEO_METRIC_FIELDS = "id,create_time,duration,view_count,like_count,comment_count,share_count";
const scopes = value => typeof value === "string" ? value.split(/[ ,]+/).filter(Boolean) : [];
export function createTikTokProvider(config, fetchImpl = fetch) {
  async function call(path, { method = "POST", token, body, signal } = {}) {
    const deadline = AbortSignal.timeout(8000);
    const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;
    let response;
    try {
      response = await fetchImpl("https://open.tiktokapis.com" + path, {
        method, signal: combined, redirect: "error", cache: "no-store",
        headers: { ...(token && { Authorization: "Bearer " + token }),
          "Content-Type": body instanceof URLSearchParams ? "application/x-www-form-urlencoded" : "application/json" },
        ...(body && { body: body instanceof URLSearchParams ? body.toString() : JSON.stringify(body) }),
      });
    } catch {
      signal?.throwIfAborted();
      throw new TikTokError("TIKTOK_NETWORK_ERROR", false, true);
    }
    const value = await response.json().catch(() => null);
    const code = typeof value?.error === "string" ? value.error : value?.error?.code;
    const authFailure = ["invalid_grant", "access_token_invalid", "scope_not_authorized", "invalid_scope"].includes(code);
    if (!response.ok || !value || typeof value !== "object") {
      const error = new TikTokError("TIKTOK_REQUEST_FAILED", response.status === 401 || authFailure, response.status === 429 || response.status >= 500);
      const retry = Number(response.headers.get("retry-after"));
      error.retryAfterMs = Number.isFinite(retry) && retry > 0 ? Math.min(retry * 1000, 30000) : 0;
      throw error;
    }
    if (code && code !== "ok") {
      const permanent = ["invalid_grant", "access_token_invalid", "scope_not_authorized", "invalid_scope"].includes(code);
      throw new TikTokError("TIKTOK_REQUEST_FAILED", permanent, ["rate_limit_exceeded", "internal_error"].includes(code));
    }
    return value.data ?? value;
  }
  function normalizeTokens(raw, fallbackScopes) {
    const granted = scopes(raw.scope ?? fallbackScopes?.join(","));
    if (typeof raw.open_id !== "string" || !raw.open_id || typeof raw.access_token !== "string" || !raw.access_token ||
      typeof raw.refresh_token !== "string" || !raw.refresh_token ||
      !Number.isFinite(raw.expires_in) || raw.expires_in <= 0 ||
      !Number.isFinite(raw.refresh_expires_in) || raw.refresh_expires_in <= 0 ||
      !REQUIRED_SCOPES.every(scope => granted.includes(scope))) throw new TikTokError("TIKTOK_AUTHORIZATION_REQUIRED", true);
    const now = Date.now();
    return { open_id: raw.open_id, access_token: raw.access_token, refresh_token: raw.refresh_token,
      expires_at: new Date(now + raw.expires_in * 1000).toISOString(),
      refresh_expires_at: new Date(now + raw.refresh_expires_in * 1000).toISOString(), scopes: granted };
  }
  return {
    authorizationUrl(state, { switchAccount = false } = {}) {
      const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
      url.search = new URLSearchParams({ client_key: config.clientKey, response_type: "code",
        scope: REQUIRED_SCOPES.join(","), redirect_uri: config.redirectUri, state }).toString();
      if (switchAccount) url.searchParams.set("disable_auto_auth", "1");
      return url.href;
    },
    async exchange(code, signal) {
      return normalizeTokens(await call("/v2/oauth/token/", { body: new URLSearchParams({
        client_key: config.clientKey, client_secret: config.clientSecret, code, grant_type: "authorization_code", redirect_uri: config.redirectUri,
      }), signal }));
    },
    async refresh(refreshToken, granted, signal) {
      return normalizeTokens(await call("/v2/oauth/token/", { body: new URLSearchParams({
        client_key: config.clientKey, client_secret: config.clientSecret, refresh_token: refreshToken, grant_type: "refresh_token",
      }), signal }), granted);
    },
    async profile(accessToken, signal) {
      const raw = await call("/v2/user/info/?fields=open_id,display_name,avatar_url", { method: "GET", token: accessToken, signal });
      if (typeof raw.user?.open_id !== "string" || !raw.user.open_id) throw new TikTokError();
      return raw.user;
    },
    async list(accessToken, cursor, signal) {
      const fields = "id,create_time,title,video_description,duration,cover_image_url,share_url,view_count,like_count,comment_count,share_count";
      const raw = await call("/v2/video/list/?fields=" + fields, { token: accessToken, body: { max_count: 20, ...(cursor != null && { cursor }) }, signal });
      if (!Array.isArray(raw.videos) || typeof raw.has_more !== "boolean" ||
        (raw.has_more && (!Number.isSafeInteger(raw.cursor) || raw.cursor < 0))) throw new TikTokError();
      return raw;
    },
    async queryVideos(accessToken, ids, signal) {
      const raw = await call("/v2/video/query/?fields=" + VIDEO_METRIC_FIELDS, {
        token: accessToken, signal, body: { filters: { video_ids: ids } },
      });
      if (!Array.isArray(raw.videos)) throw new TikTokError();
      return raw.videos;
    },
    revoke(accessToken, signal) {
      return call("/v2/oauth/revoke/", { body: new URLSearchParams({ client_key: config.clientKey,
        client_secret: config.clientSecret, token: accessToken }), signal });
    },
  };
}
