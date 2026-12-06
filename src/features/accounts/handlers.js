import { z } from "zod";
import { ApiError, failure, success } from "../../lib/api/errors.js";
import { COOKIE_NAME } from "./accountsService.js";
import { createPostsService } from "../posts/postsService.js";
import { preparePredictionBaseline } from "../ai/agentPrediction.js";
const cookie = (value, age) => COOKIE_NAME + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + age;
function readBinding(request) {
  const item = (request.headers.get("cookie") || "").split(";").map(value => value.trim()).find(value => value.startsWith(COOKIE_NAME + "="));
  return item?.slice(COOKIE_NAME.length + 1);
}
function validateOrigin(request, expected) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  if ((origin && origin !== expected) || request.headers.get("sec-fetch-site") === "cross-site" ||
    (referer && new URL(referer).origin !== expected)) throw new ApiError(403, "FORBIDDEN", "Permintaan berasal dari situs yang tidak diizinkan.");
  if (request.method === "POST" && origin !== expected) throw new ApiError(403, "FORBIDDEN", "Permintaan berasal dari situs yang tidak diizinkan.");
}

function callbackResult(error) {
  switch (error?.code) {
    case "TIKTOK_CONSENT_DENIED": return "cancelled";
    case "TIKTOK_STATE_INVALID":
    case "TIKTOK_CODE_INVALID": return "expired";
    case "TIKTOK_AUTHORIZATION_REQUIRED": return "permission_required";
    case "TIKTOK_CONNECTION_CHANGED":
    case "TIKTOK_RECONNECT_REQUIRED": return "account_conflict";
    case "TIKTOK_STORAGE_UNAVAILABLE": return "storage_unavailable";
    case "TIKTOK_NETWORK_ERROR":
    case "TIKTOK_REQUEST_FAILED": return "provider_failed";
    default:
      if (error?.status === 401) return "login_required";
      if (error?.status === 503) return "unavailable";
      return "failed";
  }
}

export function createAccountsHandlers({ authenticate, serviceFor, configFor, sessionFor }) {
  return async function handle(request, action) {
    let config;
    try {
      const context = await authenticate();
      const { user } = context;
      config = configFor();
      const service = serviceFor(user.id);
      if (action === "callback") {
        const params = new URL(request.url).searchParams;
        await service.callback({ state: params.get("state"), binding: readBinding(request), code: params.get("code"),
          denied: params.has("error"), signal: request.signal, sessionId: await sessionFor(context) });
        const response = Response.redirect(new URL("/dashboard/accounts?connection=connected", config.origin), 303);
        const result = new Response(null, { status: response.status, headers: response.headers });
        result.headers.set("Cache-Control", "private, no-store"); result.headers.set("Referrer-Policy", "no-referrer"); result.headers.append("Set-Cookie", cookie("", 0));
        return result;
      }
      if (action === "connect" || action === "disconnect") validateOrigin(request, config.origin);
      const query = Object.fromEntries(new URL(request.url).searchParams);
      if (action === "videos") {
        const parsed = z.object({ cursor: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() }).strict().parse(query);
        const result = await service.videos(parsed.cursor, request.signal,
          ids => createPostsService(context.supabase, user.id).linkedVideoPosts(ids));
        return success(result.data, result.meta);
      }
      if (action === "history") {
        const parsed = z.object({ before: z.iso.datetime({ offset: true }).optional() }).strict().parse(query);
        const history = await service.history(parsed.before ? new Date(parsed.before) : new Date(), request.signal, { refresh: true });
        const comparison = await preparePredictionBaseline(service, history, request.signal);
        const { videos, summary, coverage } = history;
        return success({
          videos, summary, comparison,
          coverage: { ...coverage, prediction_ready: comparison.status === "ready" },
        }, { source: "tiktok_display_api", timezone: "Asia/Jakarta" });
      }
      z.object({}).strict().parse(query);
      if (action === "connect") {
        const result = await service.connect(await sessionFor(context));
        return new Response(null, { status: 303, headers: {
          Location: result.url, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "Set-Cookie": cookie(result.binding, 600),
        } });
      }
      if (action === "disconnect") {
        const body = await request.text();
        if (body) {
          let parsed;
          try {
            parsed = JSON.parse(body);
          } catch {
            throw new ApiError(422, "VALIDATION_ERROR", "Permintaan tidak valid.");
          }
          z.object({}).strict().parse(parsed);
        }
        return success(await service.disconnect(request.signal));
      }
      return success(await service.metadata());
    } catch (error) {
      if (action === "callback") {
        const origin = config?.origin || new URL(request.url).origin;
        const status = callbackResult(error);
        if (status !== "cancelled") console.warn("TikTok callback did not complete", { status });
        return new Response(null, { status: 303, headers: {
          Location: new URL("/dashboard/accounts?connection=" + status, origin).href,
          "Cache-Control": "private, no-store", "Set-Cookie": cookie("", 0), "Referrer-Policy": "no-referrer",
        } });
      }
      return failure(error);
    }
  };
}
