import { randomBytes, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { ApiError } from "../../lib/api/errors.js";
import { createTokenCipher, hashSecret } from "./tokenCrypto.js";
import { createVideoSelection } from "./videoSelection.js";
import { TIKTOK_VIDEO_BATCH_SIZE, TikTokError } from "./provider.js";
import { collectAccountHistory, normalizeTikTokVideo, safeHttps, summarizeAccountHistory } from "./history.js";
export const COOKIE_NAME = "__Host-nobnob-tiktok-state";
const reconnect = () => new ApiError(409, "TIKTOK_RECONNECT_REQUIRED", "Hubungkan kembali akun TikTok untuk melanjutkan.");
export function createAccountsService({ repository: repo, provider, config, cache = new Map() }, userId) {
  z.uuid().parse(userId);
  const cipher = createTokenCipher(config.key);
  const selections = createVideoSelection(config.key);
  const clearCache = () => { for (const key of cache.keys()) if (key.startsWith(userId + ":")) cache.delete(key); };
  const predictionCacheKey = epoch => userId + ":" + epoch + ":prediction";
  function put(key, value, ttl = 300000) {
    cache.delete(key); cache.set(key, { value, expires: Date.now() + ttl });
    while (cache.size > 200) cache.delete(cache.keys().next().value);
  }
  async function current() { return repo.read_connection(userId); }
  async function assertCurrent(connection) {
    const latest = await current();
    if (!latest || latest.status !== "connected" || latest.epoch !== connection.epoch) {
      clearCache(); throw new ApiError(409, "TIKTOK_CONNECTION_CHANGED", "Koneksi TikTok telah berubah. Muat ulang halaman.");
    }
  }
  const safe = connection => connection ? {
    id: connection.id, display_name: connection.display_name,
    avatar_url: safeHttps(connection.avatar_url),
    status: connection.status === "connected" && !connection.envelope ? "reconnect_required" : connection.status,
    expires_at: connection.expires_at, last_sync_at: connection.last_sync_at,
    has_token: !!connection.envelope,
  } : { status: "not_connected", has_token: false };
  async function access(signal) {
    const until = Date.now() + 11000;
    for (;;) {
      signal?.throwIfAborted();
      const connection = await current();
      if (!connection || connection.status !== "connected" || !connection.envelope) throw reconnect();
      const tokens = cipher.decrypt(connection.envelope, userId, connection.open_id);
      if (Date.parse(connection.expires_at) > Date.now() + 60000) return { connection, token: tokens.access_token };
      const lease = randomUUID();
      if (await repo.claim_refresh(userId, connection.version, lease)) {
        try {
          if (Date.parse(tokens.refresh_expires_at) <= Date.now()) {
            const error = reconnect(); error.permanent = true; throw error;
          }
          const refreshed = await provider.refresh(tokens.refresh_token, connection.scopes, signal);
          if (refreshed.open_id !== connection.open_id) {
            const error = reconnect(); error.permanent = true; throw error;
          }
          await repo.finish_refresh(userId, connection.version, lease, refreshed.expires_at,
            cipher.encrypt(refreshed, userId, refreshed.open_id), refreshed.scopes);
        } catch (error) {
          await repo.fail_refresh(userId, lease, !!error.permanent);
          if (error.permanent) clearCache();
          throw error;
        }
      } else {
        if (Date.now() >= until) throw new ApiError(503, "TIKTOK_REFRESH_BUSY", "Koneksi sedang diperbarui. Silakan coba lagi.");
        await sleep(250, undefined, { signal });
      }
    }
  }
  async function invalidateAccess(connection) {
    const lease = randomUUID();
    if (await repo.claim_refresh(userId, connection.version, lease)) await repo.fail_refresh(userId, lease, true);
    clearCache();
  }

  async function page(cursor, signal, refresh = false) {
    const { connection, token } = await access(signal);
    const key = userId + ":" + connection.epoch + ":page:" + (cursor ?? "first");
    const cached = cache.get(key);
    if (!refresh && cached && cached.expires > Date.now()) { await assertCurrent(connection); return cached.value; }
    let raw;
    try { raw = await provider.list(token, cursor, signal); }
    catch (error) {
      if (error.permanent) await invalidateAccess(connection);
      throw error;
    }
    const result = { videos: raw.videos.map(normalizeTikTokVideo), cursor: raw.has_more ? raw.cursor : null,
      has_more: raw.has_more, fetched_at: new Date().toISOString(), epoch: connection.epoch };
    await assertCurrent(connection); put(key, result);
    return result;
  }
  return {
    async metadata() { return safe(await current()); },
    async connect(sessionId, { switchAccount = false } = {}) {
      if (!sessionId) throw new ApiError(401, "UNAUTHENTICATED", "Silakan masuk kembali ke NobNob.");
      const nonce = randomBytes(32).toString("base64url");
      const state = switchAccount ? `switch.${nonce}` : nonce;
      const binding = randomBytes(32).toString("base64url");
      await repo.begin_oauth(userId, randomUUID(), hashSecret(state), hashSecret(binding + ":" + sessionId));
      return { url: provider.authorizationUrl(state, { switchAccount }), binding };
    },
    async callback({ state, binding, code, denied, signal, sessionId }) {
      if (!sessionId || !/^(?:switch\.)?[A-Za-z0-9_-]{43}$/.test(state ?? "") || !/^[A-Za-z0-9_-]{43}$/.test(binding ?? "")) {
        throw new ApiError(409, "TIKTOK_STATE_INVALID", "Permintaan koneksi tidak berlaku.");
      }
      const requestId = await repo.consume_oauth(userId, hashSecret(state), hashSecret(binding + ":" + sessionId));
      if (denied) throw new ApiError(409, "TIKTOK_CONSENT_DENIED", "Izin koneksi TikTok dibatalkan.");
      if (typeof code !== "string" || !code || code.length > 4096) throw new ApiError(422, "TIKTOK_CODE_INVALID", "Permintaan koneksi tidak valid.");
      const tokens = await provider.exchange(code, signal);
      const profile = await provider.profile(tokens.access_token, signal);
      if (profile.open_id !== tokens.open_id) throw reconnect();
      const previousAccount = state.startsWith("switch.") ? await current() : null;
      const status = await repo.offer_connection(userId, requestId, tokens.open_id, profile.display_name ?? null,
        safeHttps(profile.avatar_url), tokens.expires_at, cipher.encrypt(tokens, userId, tokens.open_id), tokens.scopes);
      if (status === "connected") {
        clearCache();
        if (previousAccount?.open_id === tokens.open_id) return "same_account";
      }
      return status;
    },
    async recovery(binding, sessionId) {
      if (!sessionId || !/^[A-Za-z0-9_-]{43}$/.test(binding ?? "")) return null;
      return repo.read_recovery(userId, hashSecret(binding + ":" + sessionId));
    },
    async resolveRecovery({ id, confirm, binding, sessionId }) {
      if (!sessionId || !/^[A-Za-z0-9_-]{43}$/.test(binding ?? "")) {
        throw new ApiError(409, "TIKTOK_RECOVERY_EXPIRED", "Permintaan pemulihan berakhir. Hubungkan TikTok kembali.");
      }
      await repo.resolve_recovery(userId, id, hashSecret(binding + ":" + sessionId), confirm);
      if (confirm) clearCache();
      return { status: confirm ? "connected" : "cancelled" };
    },
    async videos(cursor, signal, linkedPosts) {
      const result = await page(cursor, signal);
      const videos = result.videos.filter(Boolean);
      const links = linkedPosts ? await linkedPosts(videos.map(video => video.id)) : new Map();
      return { data: videos.map(video => {
        const linkedPostId = links.get(video.id) ?? null;
        return { ...video, linked_post_id: linkedPostId,
          selection_token: linkedPostId ? null : selections.issue(video, userId, result.epoch) };
      }), meta: { next_cursor: result.cursor, has_more: result.has_more,
        invalid_video_count: result.videos.length - videos.length, fetched_at: result.fetched_at } };
    },
    async videoMetrics(videoIds, signal) {
      const ids = [...new Set(videoIds)].filter(id => typeof id === "string" && /^\d+$/.test(id)).sort();
      const source = "tiktok_display_api";
      if (!ids.length) return { videos: [], fetch_meta: { source, fetched_at: null } };

      const deadline = AbortSignal.timeout(15000);
      const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
      const { connection, token } = await access(requestSignal);
      const videos = new Map();
      let next = 0;
      let oldestFetch = null;
      let failure;
      let authorizationFailure;

      async function loadBatch() {
        while (next < ids.length && !requestSignal.aborted && !authorizationFailure) {
          const batch = ids.slice(next, next + TIKTOK_VIDEO_BATCH_SIZE);
          next += TIKTOK_VIDEO_BATCH_SIZE;
          const key = userId + ":" + connection.epoch + ":metrics:" + batch.join(",");
          const cached = cache.get(key);
          let result = cached?.expires > Date.now() ? cached.value : null;
          if (!result) {
            try {
              const raw = await provider.queryVideos(token, batch, requestSignal);
              const requested = new Set(batch);
              const normalized = raw.map(normalizeTikTokVideo).filter(video => video && requested.has(video.id));
              result = { videos: normalized, fetchedAt: new Date().toISOString() };
              put(key, result);
            } catch (error) {
              if (error.permanent) authorizationFailure = error;
              failure ??= error;
              continue;
            }
          }
          for (const video of result.videos) videos.set(video.id, video);
          if (!oldestFetch || result.fetchedAt < oldestFetch) oldestFetch = result.fetchedAt;
        }
      }

      await Promise.all(Array.from({ length: Math.min(3, Math.ceil(ids.length / TIKTOK_VIDEO_BATCH_SIZE)) }, loadBatch));
      signal?.throwIfAborted();
      if (authorizationFailure) {
        await invalidateAccess(connection);
        throw reconnect();
      }
      await assertCurrent(connection);
      if (!oldestFetch && (failure || deadline.aborted)) throw failure ?? new TikTokError("TIKTOK_NETWORK_ERROR", false, true);
      return {
        videos: [...videos.values()].map(video => ({ ...video, videoId: video.id })),
        fetch_meta: { source, fetched_at: oldestFetch },
      };
    },
    async resolveVideoSelection(token) {
      const connection = await current();
      if (!connection || connection.status !== "connected" || !connection.envelope) throw reconnect();
      return selections.read(token, userId, connection.epoch);
    },
    async history(before, signal, { refresh = false } = {}) {
      const connection = await current();
      if (!connection || connection.status !== "connected") throw reconnect();
      const key = userId + ":" + connection.epoch + ":history";
      const cached = cache.get(key);
      if (!refresh && cached && cached.expires > Date.now()) {
        await assertCurrent(connection);
        const { videos, coverage } = cached.value;
        const summary = summarizeAccountHistory(videos, before);
        return { videos, summary, epoch: connection.epoch,
          coverage: { ...coverage, before: before.toISOString(), prediction_ready: summary.eligible_videos > 0 } };
      }
      const result = await collectAccountHistory({
        getPage: (cursor, pageSignal) => page(cursor, pageSignal, refresh), before, signal,
      });
      await assertCurrent(connection);
      if (result.coverage.status === "complete") put(key, result);
      return { ...result, epoch: connection.epoch };
    },
    claimPredictionBaseline(epoch, fingerprint, version, lease) {
      const key = predictionCacheKey(epoch);
      const entry = cache.get(key);
      if (entry && entry.expires > Date.now()) {
        if (entry.value.lease) return { status: "pending" };
        const { baseline } = entry.value;
        if (baseline.fingerprint === fingerprint && (!version || baseline.model_version === version))
          return { status: "ready", baseline };
      }
      put(key, { lease }, 30000);
      return { status: "claimed" };
    },
    async finishPredictionBaseline(epoch, lease, baseline) {
      const key = predictionCacheKey(epoch);
      const entry = cache.get(key);
      if (entry?.value.lease !== lease || entry.expires <= Date.now()) return false;
      if (baseline) {
        await assertCurrent({ epoch });
        if (cache.get(key) !== entry || entry.expires <= Date.now()) return false;
        put(key, { baseline });
      } else cache.delete(key);
      return true;
    },
    async disconnect() {
      await repo.disconnect_encrypted(userId);
      clearCache();
      return { status: "disconnected", has_token: false, revoked: false,
        warning: "Koneksi NobNob sudah diputus. Anda dapat mencabut izin NobNob melalui pengaturan TikTok." };
    },
  };
}
