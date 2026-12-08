import fs from "node:fs";
import path from "node:path";
import { ApiError } from "../../lib/api/errors.js";
import { idSchema } from "../../features/posts/postSchema.js";
import {
  WIB_TIMEZONE,
  addDaysToYmd,
  diffDaysYmd,
  getTodayWib,
  isValidYmd,
  wibDateRangeToUtcBounds,
} from "../time/wib.js";
import {
  aggregateLinkedVideoStats,
  extractTikTokVideoId,
  normalizeLinkedVideoRecord,
} from "./aggregation.js";

export const MAX_ANALYTICS_RANGE_DAYS = 90;
export const ALLOWED_ANALYTICS_PERIODS = ["7d", "30d", "custom"];
export const ALLOWED_ANALYTICS_SOURCES = ["live", "simulation"];
export const DEFAULT_ANALYTICS_PERIOD = "30d";
export const DEFAULT_ANALYTICS_SOURCE = "live";

export const ANALYTICS_POST_COLUMNS =
  "id, title, duration_seconds, caption, hashtags, scheduled_at, status, video_url, created_at, updated_at";

export const SIMULATION_NOTICE_ID =
  "Menampilkan data simulasi kontrak S1-07 untuk pratinjau UI. Data ini terpisah dari statistik akun TikTok nyata milik usaha Anda.";

export const PENDING_SYNC_NOTICE_ID =
  "Menampilkan video tertaut milik usaha Anda dari database. Statistik views, likes, komentar, dan shares menunggu sinkronisasi layanan TikTok (S2-10).";

export const EMPTY_LIVE_NOTICE_ID =
  "Belum ada Post berstatus Sudah Upload yang memiliki tautan video TikTok.";

const FALLBACK_S107_FIXTURE = {
  _simulation: true,
  novan_tiktok_input_sample: {
    fetch_meta: {
      fetch_status: "partial",
      fetched_at: "2026-11-19T16:00:00+07:00",
      source: "simulation_fixture",
    },
    videos: [
      {
        video_id: "7438291045678901234",
        video_url: "https://www.tiktok.com/@kedainobnob/video/7438291045678901234",
        published_at: "2026-11-18T19:00:00+07:00",
        metrics: { views: 12400, likes: 850, comments: 42, shares: 19 },
        metrics_state: "ok",
      },
      {
        video_id: "7438291045678905678",
        video_url: "https://www.tiktok.com/@kedainobnob/video/7438291045678905678",
        published_at: "2026-11-15T12:15:00+07:00",
        metrics: { views: 300, likes: 0, comments: null, shares: 0 },
        metrics_state: "partial",
      },
    ],
  },
  analytics_scenarios: {
    partial_7d: {
      data: {
        top_videos: [
          {
            post_id: "22222222-2222-4222-8222-222222222222",
            post_title: "Review Menu Baru Kopi Susu",
            video_id: "7438291045678901234",
            video_url: "https://www.tiktok.com/@kedainobnob/video/7438291045678901234",
            published_at: "2026-11-18T19:00:00+07:00",
            metrics: { views: 12400, likes: 850, comments: 42, shares: 19 },
          },
          {
            post_id: "33333333-3333-4333-8333-333333333333",
            post_title: "Teaser Minuman Sore",
            video_id: "7438291045678905678",
            video_url: "https://www.tiktok.com/@kedainobnob/video/7438291045678905678",
            published_at: "2026-11-15T12:15:00+07:00",
            metrics: { views: 300, likes: 0, comments: null, shares: 0 },
          },
        ],
        unresolved_videos: [
          {
            post_id: "44444444-4444-4444-8444-444444444444",
            post_title: "Promo Akhir Pekan",
            video_id: "7438291045678909999",
            reason: "missing_in_tiktok_response",
          },
        ],
      },
    },
    complete_zero_metrics_example: {
      data: {
        top_videos: [
          {
            post_id: "55555555-5555-4555-8555-555555555555",
            post_title: "Video Baru Upload",
            video_id: "7438291045678900001",
            video_url: "https://www.tiktok.com/@kedainobnob/video/7438291045678900001",
            published_at: "2026-11-19T15:50:00+07:00",
            metrics: { views: 0, likes: 0, comments: 0, shares: 0 },
          },
        ],
      },
    },
  },
};

let cachedFixture = null;

function loadS107SimulationFixture() {
  if (cachedFixture) return cachedFixture;
  try {
    const fixturePath = path.resolve(
      process.cwd(),
      "docs/features/fixtures/s1-07-calendar-analytics.fixture.json",
    );
    const raw = fs.readFileSync(fixturePath, "utf8");
    cachedFixture = JSON.parse(raw);
    return cachedFixture;
  } catch {
    cachedFixture = FALLBACK_S107_FIXTURE;
    return cachedFixture;
  }
}

/**
 * Derive deterministic simulation items directly from
 * `docs/features/fixtures/s1-07-calendar-analytics.fixture.json`.
 */
export function buildSimulationAnalyticsItems(fixture = loadS107SimulationFixture()) {
  const partialScenario = fixture?.analytics_scenarios?.partial_7d?.data;
  const zeroScenario =
    fixture?.analytics_scenarios?.complete_zero_metrics_example?.data;
  const sampleVideos = fixture?.novan_tiktok_input_sample?.videos ?? [];

  const sampleByVideoId = new Map(
    sampleVideos
      .filter((v) => v?.video_id)
      .map((v) => [String(v.video_id), v]),
  );

  const items = [];

  for (const topVideo of partialScenario?.top_videos ?? []) {
    const videoId = String(topVideo.video_id);
    const sample = sampleByVideoId.get(videoId) ?? topVideo;
    const item = normalizeLinkedVideoRecord(
      {
        id: topVideo.post_id,
        title: topVideo.post_title,
        status: "uploaded",
        video_url: topVideo.video_url ?? sample?.video_url,
        duration_seconds: videoId === "7438291045678901234" ? 60 : 30,
        scheduled_at: topVideo.published_at ?? sample?.published_at,
      },
      {
        video_id: videoId,
        video_url: topVideo.video_url ?? sample?.video_url,
        published_at: topVideo.published_at ?? sample?.published_at,
        metrics: topVideo.metrics ?? sample?.metrics,
      },
    );
    if (item) items.push(item);
  }

  for (const zeroVideo of zeroScenario?.top_videos ?? []) {
    const videoId = String(zeroVideo.video_id);
    const item = normalizeLinkedVideoRecord(
      {
        id: zeroVideo.post_id,
        title: zeroVideo.post_title,
        status: "uploaded",
        video_url: zeroVideo.video_url,
        duration_seconds: 45,
        scheduled_at: zeroVideo.published_at,
      },
      {
        video_id: videoId,
        video_url: zeroVideo.video_url,
        published_at: zeroVideo.published_at,
        metrics: zeroVideo.metrics,
      },
    );
    if (item) items.push(item);
  }

  for (const unresolved of partialScenario?.unresolved_videos ?? []) {
    const videoId = String(unresolved.video_id);
    const item = normalizeLinkedVideoRecord(
      {
        id: unresolved.post_id,
        title: unresolved.post_title,
        status: "uploaded",
        video_url: `https://www.tiktok.com/@kedainobnob/video/${videoId}`,
        duration_seconds: 35,
        scheduled_at: "2026-11-08T18:30:00+07:00",
      },
      null,
    );
    if (item) items.push(item);
  }

  return items;
}

function toSearchParams(input) {
  if (input instanceof URLSearchParams) return input;
  const params = new URLSearchParams();
  if (input && typeof input === "object") {
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    }
  }
  return params;
}

/**
 * Parse and validate `GET /api/analytics` query parameters in WIB (`Asia/Jakarta`).
 * Supports:
 * - `period=7d|30d|custom` (default `30d`; also accepts `preset` alias)
 * - `from=YYYY-MM-DD`, `to=YYYY-MM-DD` (required when `period=custom`, `from <= to`)
 * Daily chart reports limit custom ranges to 90 days.
 * - `source=live|simulation` (default `live`)
 */
export function parseAnalyticsQuery(rawSearchParams, now = new Date(), { includeDailySeries = true } = {}) {
  const searchParams = toSearchParams(rawSearchParams);
  const rawPeriod = searchParams.get("period") ?? searchParams.get("preset");
  const rawSource = searchParams.get("source");
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  const period =
    rawPeriod !== null && rawPeriod.trim() !== ""
      ? rawPeriod.trim()
      : DEFAULT_ANALYTICS_PERIOD;
  const source =
    rawSource !== null && rawSource.trim() !== ""
      ? rawSource.trim()
      : DEFAULT_ANALYTICS_SOURCE;

  const fields = {};

  if (!ALLOWED_ANALYTICS_PERIODS.includes(period)) {
    fields.period =
      "Parameter 'period' hanya menerima '7d', '30d', atau 'custom'.";
  }

  if (!ALLOWED_ANALYTICS_SOURCES.includes(source)) {
    fields.source =
      "Parameter 'source' hanya menerima 'live' atau 'simulation'.";
  }

  const todayWib = getTodayWib(now);
  let fromWib = null;
  let toWib = null;

  if (period === "7d") {
    toWib = todayWib;
    fromWib = addDaysToYmd(todayWib, -6);
  } else if (period === "30d") {
    toWib = todayWib;
    fromWib = addDaysToYmd(todayWib, -29);
  } else if (period === "custom") {
    if (!fromParam || !isValidYmd(fromParam)) {
      fields.from =
        "Parameter 'from' wajib diisi dengan format YYYY-MM-DD yang valid untuk rentang khusus.";
    }
    if (!toParam || !isValidYmd(toParam)) {
      fields.to =
        "Parameter 'to' wajib diisi dengan format YYYY-MM-DD yang valid untuk rentang khusus.";
    }
    if (!fields.from && !fields.to) {
      if (fromParam > toParam) {
        fields.to = "Tanggal akhir 'to' tidak boleh lebih awal dari 'from'.";
      } else if (includeDailySeries && diffDaysYmd(fromParam, toParam) > MAX_ANALYTICS_RANGE_DAYS) {
        fields.to = `Rentang analitik maksimal ${MAX_ANALYTICS_RANGE_DAYS} hari.`;
      } else {
        fromWib = fromParam;
        toWib = toParam;
      }
    }
  }

  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Parameter query analitik tidak valid.",
        fields,
      },
    };
  }

  const bounds = wibDateRangeToUtcBounds(fromWib, toWib);
  const daysCount = diffDaysYmd(fromWib, toWib);

  return {
    ok: true,
    query: {
      period,
      source,
      from: fromWib,
      to: toWib,
      fromWib,
      toWib,
      daysCount,
      todayWib,
      ...bounds,
    },
  };
}

function checkAnalyticsDatabaseError(error) {
  if (!error) return;
  if (error.code === "42501") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Akses untuk membaca data analitik tidak tersedia.",
    );
  }
  throw new ApiError(
    503,
    "DATABASE_ERROR",
    "Gagal mengambil data Post tertaut dari database.",
  );
}

function indexLiveMetricsByVideoId(livePayload) {
  const byVideoId = new Map();
  if (!livePayload) return byVideoId;

  if (livePayload instanceof Map) {
    for (const [k, v] of livePayload.entries()) {
      byVideoId.set(String(k), v);
    }
    return byVideoId;
  }

  const list = Array.isArray(livePayload)
    ? livePayload
    : Array.isArray(livePayload.videos)
      ? livePayload.videos
      : null;

  if (list) {
    for (const item of list) {
      const id =
        item?.videoId ??
        item?.video_id ??
        item?.video?.id ??
        extractTikTokVideoId(item?.videoUrl ?? item?.video_url ?? item?.video?.url);
      if (id) {
        byVideoId.set(String(id), item);
      }
    }
    return byVideoId;
  }

  if (typeof livePayload === "object") {
    for (const [key, value] of Object.entries(livePayload)) {
      if (/^\d+$/.test(key) && value && typeof value === "object") {
        byVideoId.set(String(key), value);
      }
    }
  }

  return byVideoId;
}

/**
 * Create a user-scoped Analytics service backed by Supabase `public.posts`
 * and an optional live TikTok metrics resolver/adapter (`fetchLiveMetrics`).
 * Enforces explicit `.eq("user_id", userId)` ownership scoping alongside RLS.
 */
export function createAnalyticsService(supabase, userId, options = {}) {
  idSchema.parse(userId);
  const { fetchLiveMetrics = null, includeDailySeries = true } = options;

  async function getReport(searchParams, now = new Date(), signal) {
    const parsed = parseAnalyticsQuery(searchParams, now, { includeDailySeries });
    if (!parsed.ok) {
      throw new ApiError(
        422,
        parsed.error.code,
        parsed.error.message,
        parsed.error.fields,
      );
    }

    const {
      period,
      source,
      fromWib,
      toWib,
      daysCount,
      rangeStartWibIso,
      rangeEndExclusiveWibIso,
    } = parsed.query;

    if (source === "simulation") {
      const fixture = loadS107SimulationFixture();
      const simulationItems = buildSimulationAnalyticsItems(fixture);
      const aggregated = aggregateLinkedVideoStats(simulationItems, {
        period,
        from: fromWib,
        to: toWib,
        now,
        includeDailySeries,
      });

      return {
        data: aggregated,
        meta: {
          timezone: WIB_TIMEZONE,
          period,
          from_wib: fromWib,
          to_wib: toWib,
          days_count: daysCount,
          range_start: rangeStartWibIso,
          range_end_exclusive: rangeEndExclusiveWibIso,
          source: "simulation",
          dataSource: "simulation",
          isSimulation: true,
          fetchedAt:
            fixture?.novan_tiktok_input_sample?.fetch_meta?.fetched_at ?? null,
          notice: SIMULATION_NOTICE_ID,
        },
      };
    }

    const rows = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase
        .from("posts").select(ANALYTICS_POST_COLUMNS)
        .eq("user_id", userId).eq("status", "uploaded")
        .not("video_url", "is", null)
        .order("id", { ascending: true })
        .range(offset, offset + 499).abortSignal(signal);
      checkAnalyticsDatabaseError(error);
      rows.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }

    const linkedRows = (rows ?? []).filter(
      (row) => row && row.status === "uploaded" && typeof row.video_url === "string" && row.video_url.trim().length > 0,
    );

    let liveMetricsMap = new Map();
    let liveMeta = null;
    const hasLiveAdapter = typeof fetchLiveMetrics === "function";

    if (hasLiveAdapter && linkedRows.length > 0) {
      const videoIds = [
        ...new Set(
          linkedRows
            .map((row) => extractTikTokVideoId(row.video_url))
            .filter(Boolean),
        ),
      ];
      const livePayload = await fetchLiveMetrics({
        userId,
        signal,
        posts: linkedRows,
        videoIds,
        period,
        fromWib,
        toWib,
      });
      liveMetricsMap = indexLiveMetricsByVideoId(livePayload);
      if (livePayload && typeof livePayload === "object" && !Array.isArray(livePayload)) {
        liveMeta = livePayload.fetch_meta ?? livePayload.meta ?? null;
      }
    }

    const normalizedItems = linkedRows
      .map((row) => {
        const videoId = extractTikTokVideoId(row.video_url);
        const liveMetric = videoId ? liveMetricsMap.get(videoId) ?? null : null;
        return normalizeLinkedVideoRecord(row, liveMetric);
      })
      .filter(Boolean);

    const aggregated = aggregateLinkedVideoStats(normalizedItems, {
      period,
      from: fromWib,
      to: toWib,
      now,
      includeDailySeries,
    });

    let dataSource = "pending_sync";
    let notice = PENDING_SYNC_NOTICE_ID;

    if (normalizedItems.length === 0) {
      dataSource = "empty";
      notice = EMPTY_LIVE_NOTICE_ID;
    } else if (hasLiveAdapter) {
      dataSource = liveMeta?.source ?? liveMeta?.dataSource ?? "tiktok_live";
      notice = liveMeta?.notice ?? null;
    }

    return {
      data: aggregated,
      meta: {
        timezone: WIB_TIMEZONE,
        period,
        from_wib: fromWib,
        to_wib: toWib,
        days_count: daysCount,
        range_start: rangeStartWibIso,
        range_end_exclusive: rangeEndExclusiveWibIso,
        source: "live",
        dataSource,
        isSimulation: false,
        fetchedAt: liveMeta?.fetched_at ?? liveMeta?.fetchedAt ?? null,
        notice,
      },
    };
  }

  return {
    getReport,
    list: getReport,
  };
}
