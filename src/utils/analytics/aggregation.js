import {
  WIB_TIMEZONE,
  addDaysToYmd,
  diffDaysYmd,
  formatTimestampInWib,
  formatYmdLabelId,
  getTodayWib,
  isValidYmd,
} from "../time/wib.js";

export const CORE_METRIC_KEYS = ["views", "likes", "comments", "shares"];

const STATUS_LABELS = {
  draft: "Draft",
  scheduled: "Terjadwal",
  uploaded: "Sudah Upload",
};

const VIDEO_ID_REGEX = /\/(?:video|photo)\/([0-9]+)(?:[/?#]|$)/;

/**
 * Extract the 64-bit TikTok video ID as a string from a TikTok URL.
 * Always returns a string (never Number) to avoid IEEE-754 precision loss.
 */
export function extractTikTokVideoId(videoUrl) {
  if (typeof videoUrl !== "string") return null;
  const trimmed = videoUrl.trim();
  if (!trimmed) return null;
  const match = VIDEO_ID_REGEX.exec(trimmed);
  if (match) return match[1];
  const trailingDigits = /([0-9]+)$/.exec(trimmed);
  return trailingDigits ? trailingDigits[1] : null;
}

/**
 * Safely parse a metric value (integer or numeric string from TikTok scraper/API)
 * into a non-negative safe integer, or null when missing/invalid.
 * Preserves 0 and "0" as valid zero (0 !== null per S1-07 contract).
 */
export function toSafeMetricNumber(val) {
  if (val === null || val === undefined || val === "" || typeof val === "boolean") {
    return null;
  }
  if (typeof val === "number") {
    if (Number.isSafeInteger(val) && val >= 0) {
      return val;
    }
    return null;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!/^\d+$/.test(trimmed)) {
      return null;
    }
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed) && parsed >= 0) {
      return parsed;
    }
    return null;
  }
  return null;
}

function countNonNullCoreMetrics(metrics) {
  if (!metrics || typeof metrics !== "object") return 0;
  return CORE_METRIC_KEYS.reduce(
    (acc, key) => (metrics[key] !== null && metrics[key] !== undefined ? acc + 1 : acc),
    0,
  );
}

/**
 * Determine metrics availability state for a single linked video record:
 * - "available": all 4 core metrics (views, likes, comments, shares) are non-null integers >= 0
 * - "partial": 1..3 core metrics are non-null integers >= 0 and the rest are null
 * - "unavailable": all 4 core metrics are null
 */
export function resolveVideoMetricsStatus(metrics) {
  const availableCount = countNonNullCoreMetrics(metrics);
  if (availableCount === CORE_METRIC_KEYS.length) return "available";
  if (availableCount > 0) return "partial";
  return "unavailable";
}

/**
 * Normalize a linked Post row + optional TikTok live video metrics payload into
 * the unified S2-07 / S1-07 analytics item shape shared by Analytics and Dashboard.
 */
export function normalizeLinkedVideoRecord(post, liveVideoMetrics = null) {
  if (!post || typeof post !== "object") return null;

  const videoUrl =
    post.videoUrl ??
    post.video_url ??
    liveVideoMetrics?.videoUrl ??
    liveVideoMetrics?.video_url ??
    liveVideoMetrics?.video?.url ??
    null;

  const rawVideoId =
    post.videoId ??
    post.video_id ??
    extractTikTokVideoId(videoUrl) ??
    liveVideoMetrics?.videoId ??
    liveVideoMetrics?.video_id ??
    liveVideoMetrics?.video?.id ??
    null;

  const videoId = rawVideoId !== null && rawVideoId !== undefined && String(rawVideoId).trim() !== ""
    ? String(rawVideoId).trim()
    : null;

  if (!videoUrl && !videoId) {
    return null;
  }

  const rawPostId = post.postId ?? post.post_id ?? post.id ?? null;
  const postId =
    rawPostId !== null && rawPostId !== undefined && String(rawPostId).trim() !== ""
      ? String(rawPostId).trim()
      : null;

  const rawTitle = post.title ?? post.postTitle ?? post.post_title ?? "";
  const title =
    typeof rawTitle === "string" && rawTitle.trim().length > 0
      ? rawTitle.trim()
      : "Tanpa Judul";

  const status = post.status ?? "uploaded";
  const statusLabel = STATUS_LABELS[status] ?? status;
  const href = postId ? `/dashboard/posts/${postId}` : null;

  const rawUploadedAt =
    liveVideoMetrics?.published_at ??
    liveVideoMetrics?.publishedAt ??
    liveVideoMetrics?.uploaded_at ??
    liveVideoMetrics?.uploadedAt ??
    liveVideoMetrics?.video?.published_at ??
    post.uploadedAt ??
    post.uploaded_at ??
    post.publishedAt ??
    post.published_at ??
    null;

  const formattedUploadTime = rawUploadedAt
    ? formatTimestampInWib(rawUploadedAt)
    : null;

  const uploadDateWib =
    formattedUploadTime?.dateWib ??
    (isValidYmd(post.uploadDateWib) ? post.uploadDateWib : null) ??
    (isValidYmd(post.published_date_wib) ? post.published_date_wib : null);

  const uploadedAt =
    formattedUploadTime?.isoWib ??
    (typeof rawUploadedAt === "string" && formattedUploadTime ? rawUploadedAt : null);

  const uploadDateLabelId =
    formattedUploadTime?.labelDateId ??
    (uploadDateWib ? formatYmdLabelId(uploadDateWib) : null);

  const hasExplicitLiveMetrics =
    liveVideoMetrics !== null && liveVideoMetrics !== undefined;

  const rawMetricsSource = hasExplicitLiveMetrics
    ? (liveVideoMetrics?.metrics ??
        liveVideoMetrics?.video?.statistics ??
        liveVideoMetrics?.statistics ??
        liveVideoMetrics)
    : (post.metrics ?? null);

  const views = toSafeMetricNumber(
    rawMetricsSource?.views ??
      rawMetricsSource?.playCount ??
      rawMetricsSource?.view_count,
  );
  const likes = toSafeMetricNumber(
    rawMetricsSource?.likes ??
      rawMetricsSource?.diggCount ??
      rawMetricsSource?.like_count,
  );
  const comments = toSafeMetricNumber(
    rawMetricsSource?.comments ??
      rawMetricsSource?.commentCount ??
      rawMetricsSource?.comment_count,
  );
  const shares = toSafeMetricNumber(
    rawMetricsSource?.shares ??
      rawMetricsSource?.shareCount ??
      rawMetricsSource?.share_count,
  );

  const rawDuration =
    rawMetricsSource?.durationSeconds ??
    rawMetricsSource?.duration_seconds ??
    liveVideoMetrics?.durationSeconds ??
    liveVideoMetrics?.duration_seconds ??
    liveVideoMetrics?.video?.duration_seconds ??
    post.durationSeconds ??
    post.duration_seconds ??
    post.metrics?.durationSeconds ??
    null;
  const durationSeconds = toSafeMetricNumber(rawDuration);

  const metrics = {
    views,
    likes,
    comments,
    shares,
    durationSeconds,
  };

  const metricsStatus = resolveVideoMetricsStatus(metrics);

  return {
    postId,
    title,
    status,
    statusLabel,
    href,
    videoId,
    videoUrl: videoUrl ? String(videoUrl).trim() : null,
    uploadedAt,
    uploadDateWib,
    uploadDateLabelId,
    metrics,
    metricsStatus,
  };
}

/**
 * Deduplicate normalized analytics items by videoId (or postId fallback).
 * Priority per S1-07 section 5.1:
 * 1) Higher count of non-null core metrics
 * 2) Having a valid uploadDateWib
 * 3) Latest occurrence in the input array
 */
export function deduplicateAnalyticsItems(items) {
  if (!Array.isArray(items)) return [];
  const byKey = new Map();

  for (const rawItem of items) {
    const item =
      rawItem &&
      typeof rawItem === "object" &&
      "metricsStatus" in rawItem &&
      "uploadDateWib" in rawItem
        ? rawItem
        : normalizeLinkedVideoRecord(rawItem);
    if (!item) continue;

    const key = item.videoId
      ? `video:${item.videoId}`
      : item.postId
        ? `post:${item.postId}`
        : null;
    if (!key) continue;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, item);
      continue;
    }

    const existingMetricsCount = countNonNullCoreMetrics(existing.metrics);
    const nextMetricsCount = countNonNullCoreMetrics(item.metrics);

    if (nextMetricsCount > existingMetricsCount) {
      byKey.set(key, item);
    } else if (nextMetricsCount === existingMetricsCount) {
      const existingHasDate = Boolean(existing.uploadDateWib);
      const nextHasDate = Boolean(item.uploadDateWib);
      if (nextHasDate || !existingHasDate) {
        byKey.set(key, item);
      }
    }
  }

  return Array.from(byKey.values());
}

/**
 * Filter normalized analytics items strictly by inclusive WIB upload date [from, to].
 * Items without a valid YYYY-MM-DD `uploadDateWib` are excluded.
 */
export function filterAnalyticsItemsByUploadDate(items, { from, to } = {}) {
  if (!Array.isArray(items)) return [];
  const hasFrom = typeof from === "string" && isValidYmd(from);
  const hasTo = typeof to === "string" && isValidYmd(to);

  const normalized = items
    .map((item) =>
      item &&
      typeof item === "object" &&
      "metricsStatus" in item &&
      "uploadDateWib" in item
        ? item
        : normalizeLinkedVideoRecord(item),
    )
    .filter(Boolean);

  return normalized.filter((item) => {
    if (!item.uploadDateWib || !isValidYmd(item.uploadDateWib)) {
      return false;
    }
    if (hasFrom && item.uploadDateWib < from) {
      return false;
    }
    if (hasTo && item.uploadDateWib > to) {
      return false;
    }
    return true;
  });
}

/**
 * Resolve an inclusive WIB date window [fromWib, toWib] for 7d, 30d, or custom ranges.
 */
export function resolveAnalyticsPeriodRange({
  period = "30d",
  from,
  to,
  now = new Date(),
} = {}) {
  if (typeof from === "string" && typeof to === "string" && isValidYmd(from) && isValidYmd(to) && from <= to) {
    return {
      period: period === "7d" || period === "30d" ? period : "custom",
      fromWib: from,
      toWib: to,
      daysCount: diffDaysYmd(from, to),
    };
  }

  const todayWib = getTodayWib(now);
  if (period === "7d") {
    const fromWib = addDaysToYmd(todayWib, -6);
    return {
      period: "7d",
      fromWib,
      toWib: todayWib,
      daysCount: 7,
    };
  }

  const fromWib = addDaysToYmd(todayWib, -29);
  return {
    period: "30d",
    fromWib,
    toWib: todayWib,
    daysCount: 30,
  };
}

function formatShortDateLabelId(ymd) {
  const fullLabel = formatYmdLabelId(ymd);
  const commaIndex = fullLabel.indexOf(",");
  if (commaIndex === -1) return fullLabel;
  const withoutWeekday = fullLabel.slice(commaIndex + 1).trim();
  const parts = withoutWeekday.split(" ");
  return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : withoutWeekday;
}

/**
 * Build continuous daily WIB buckets from `from` to `to` inclusive for trend/bar charts.
 */
export function buildContinuousDailySeries(items, { from, to } = {}) {
  if (!from || !to || !isValidYmd(from) || !isValidYmd(to) || from > to) {
    return [];
  }

  const totalDays = diffDaysYmd(from, to);
  const bucketsByDate = new Map();

  for (let i = 0; i < totalDays; i += 1) {
    const dateWib = addDaysToYmd(from, i);
    bucketsByDate.set(dateWib, {
      dateWib,
      labelId: formatYmdLabelId(dateWib),
      shortLabelId: formatShortDateLabelId(dateWib),
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      uploadsCount: 0,
      postsWithMetricsCount: 0,
      hasMetrics: true,
      metricCounts: Object.fromEntries(CORE_METRIC_KEYS.map(key => [key, 0])),
    });
  }

  for (const item of items ?? []) {
    if (!item?.uploadDateWib) continue;
    const bucket = bucketsByDate.get(item.uploadDateWib);
    if (!bucket) continue;

    bucket.uploadsCount += 1;
    if (item.metricsStatus === "available" || item.metricsStatus === "partial") {
      bucket.postsWithMetricsCount += 1;
    }

    for (const key of CORE_METRIC_KEYS) {
      const value = item.metrics?.[key];
      if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
        bucket[key] += value;
        bucket.metricCounts[key]++;
      }
    }
  }

  for (const bucket of bucketsByDate.values()) {
    for (const key of CORE_METRIC_KEYS) {
      if (bucket.uploadsCount > 0 && bucket.metricCounts[key] === 0) bucket[key] = null;
    }
    delete bucket.metricCounts;
    bucket.hasMetrics =
      bucket.uploadsCount === 0 || bucket.postsWithMetricsCount > 0;
  }

  return Array.from(bucketsByDate.values());
}

function compareNullableMetricDesc(aVal, bVal) {
  const aValid = typeof aVal === "number" && Number.isSafeInteger(aVal);
  const bValid = typeof bVal === "number" && Number.isSafeInteger(bVal);
  if (aValid && bValid) {
    return bVal - aVal;
  }
  if (aValid && !bValid) return -1;
  if (!aValid && bValid) return 1;
  return 0;
}

function compareUploadedAtDesc(aIso, bIso) {
  const aMs = aIso ? Date.parse(aIso) : Number.NaN;
  const bMs = bIso ? Date.parse(bIso) : Number.NaN;
  const aValid = Number.isFinite(aMs);
  const bValid = Number.isFinite(bMs);
  if (aValid && bValid && aMs !== bMs) {
    return bMs - aMs;
  }
  if (aValid && !bValid) return -1;
  if (!aValid && bValid) return 1;
  return 0;
}

/**
 * Sort ranked posts by views desc, then likes desc, comments desc, shares desc,
 * newest uploadedAt desc, and deterministic videoId/postId asc.
 * Non-null metric numbers (including 0) always rank above null per S1-07 section 5.4.
 */
export function sortTopAnalyticsPosts(items) {
  if (!Array.isArray(items)) return [];

  return [...items]
    .sort((a, b) => {
      for (const key of CORE_METRIC_KEYS) {
        const diff = compareNullableMetricDesc(a.metrics?.[key], b.metrics?.[key]);
        if (diff !== 0) return diff;
      }
      const timeDiff = compareUploadedAtDesc(a.uploadedAt, b.uploadedAt);
      if (timeDiff !== 0) return timeDiff;

      const aId = String(a.videoId ?? a.postId ?? "");
      const bId = String(b.videoId ?? b.postId ?? "");
      return aId.localeCompare(bId);
    })
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
}

function buildCoverageLabelId(status, linkedPostsCount, postsWithMetricsCount) {
  if (status === "empty") {
    return "Belum ada video tertaut yang diunggah pada rentang tanggal ini.";
  }
  if (status === "complete") {
    return `Statistik lengkap untuk ${linkedPostsCount} video tertaut pada periode ini.`;
  }
  if (status === "unavailable") {
    return `Statistik TikTok belum tersedia untuk ${linkedPostsCount} video tertaut pada periode ini.`;
  }
  return `Statistik tersedia sebagian (${postsWithMetricsCount} dari ${linkedPostsCount} video tertaut).`;
}

/**
 * Shared pure aggregation function for Cleo's S2-07 Analytics and Mada's S2-05 Dashboard.
 * Produces identical totals, dailySeries, topPosts, and coverage for the same items and WIB date window.
 *
 * Null vs 0 semantics (per S1-07):
 * - A metric total (`views`, `likes`, `comments`, `shares`) is an integer >= 0 (including 0)
 *   whenever at least 1 matched linked post in `[from, to]` has a non-null value for that metric.
 * - When 0 matched posts in `[from, to]` have a value for that metric (either because
 *   `linkedPostsCount === 0` or every matched post has `null` for that metric), the total is `null`
 *   so the UI renders "—" / empty state instead of a misleading `0`.
 */
export function aggregateLinkedVideoStats(itemsInput = [], options = {}) {
  let rawItems = itemsInput;
  let resolvedOptions = options ?? {};

  if (!Array.isArray(itemsInput) && itemsInput && typeof itemsInput === "object") {
    resolvedOptions = itemsInput;
    if (Array.isArray(itemsInput.items)) {
      rawItems = itemsInput.items;
    } else if (Array.isArray(itemsInput.linkedPosts)) {
      const liveVideos = Array.isArray(itemsInput.tiktokVideos)
        ? itemsInput.tiktokVideos
        : [];
      const liveByVideoId = new Map();
      for (const video of liveVideos) {
        const id =
          video?.videoId ??
          video?.video_id ??
          video?.video?.id ??
          extractTikTokVideoId(video?.videoUrl ?? video?.video_url ?? video?.video?.url);
        if (id) {
          liveByVideoId.set(String(id), video);
        }
      }
      rawItems = itemsInput.linkedPosts.map((post) => {
        const vid =
          post?.videoId ??
          post?.video_id ??
          extractTikTokVideoId(post?.videoUrl ?? post?.video_url);
        const live = vid ? liveByVideoId.get(String(vid)) ?? null : null;
        return normalizeLinkedVideoRecord(post, live);
      });
    } else {
      rawItems = [];
    }
  }

  const periodInput =
    typeof resolvedOptions.period === "object" && resolvedOptions.period !== null
      ? resolvedOptions.period
      : resolvedOptions;

  const { period, fromWib, toWib, daysCount } = resolveAnalyticsPeriodRange({
    period: periodInput.period ?? periodInput.preset ?? "30d",
    from: periodInput.from ?? periodInput.fromWib ?? periodInput.from_wib,
    to: periodInput.to ?? periodInput.toWib ?? periodInput.to_wib,
    now: resolvedOptions.now ?? periodInput.now ?? new Date(),
  });

  const deduplicatedAll = deduplicateAnalyticsItems(rawItems);
  const totalLinkedPostsCount = deduplicatedAll.length;
  const unresolvedDateCount = deduplicatedAll.filter(
    (item) => !item.uploadDateWib || !isValidYmd(item.uploadDateWib),
  ).length;

  const filteredItems = filterAnalyticsItemsByUploadDate(deduplicatedAll, {
    from: fromWib,
    to: toWib,
  });

  const linkedPostsCount = filteredItems.length;
  const excludedOutsidePeriodCount =
    totalLinkedPostsCount - linkedPostsCount - unresolvedDateCount;

  let completePostsCount = 0;
  let partialPostsCount = 0;
  let unavailablePostsCount = 0;

  for (const item of filteredItems) {
    if (item.metricsStatus === "available") {
      completePostsCount += 1;
    } else if (item.metricsStatus === "partial") {
      partialPostsCount += 1;
    } else {
      unavailablePostsCount += 1;
    }
  }

  const postsWithMetricsCount = completePostsCount + partialPostsCount;

  const metricTotals = {};
  const metricBreakdown = {};

  for (const key of CORE_METRIC_KEYS) {
    let sum = 0;
    let availableCount = 0;
    for (const item of filteredItems) {
      const val = item.metrics?.[key];
      if (typeof val === "number" && Number.isSafeInteger(val) && val >= 0) {
        sum += val;
        availableCount += 1;
      }
    }
    const missingCount = linkedPostsCount - availableCount;
    const value = availableCount > 0 ? sum : null;
    const status =
      linkedPostsCount === 0
        ? "empty"
        : availableCount === linkedPostsCount
          ? "complete"
          : availableCount > 0
            ? "partial"
            : "unavailable";

    metricTotals[key] = value;
    metricBreakdown[key] = {
      value,
      status,
      availableCount,
      missingCount,
    };
  }

  let coverageStatus = "empty";
  if (linkedPostsCount === 0) {
    coverageStatus = "empty";
  } else if (completePostsCount === linkedPostsCount) {
    coverageStatus = "complete";
  } else if (postsWithMetricsCount === 0) {
    coverageStatus = "unavailable";
  } else {
    coverageStatus = "partial";
  }

  const dailySeries = resolvedOptions.includeDailySeries === false ? [] : buildContinuousDailySeries(filteredItems, {
    from: fromWib,
    to: toWib,
  });

  const topPosts = sortTopAnalyticsPosts(filteredItems);

  const coverage = {
    status: coverageStatus,
    state: coverageStatus,
    totalLinkedPostsCount,
    linkedPostsCount,
    postsWithMetricsCount,
    completePostsCount,
    partialPostsCount,
    unavailablePostsCount,
    excludedOutsidePeriodCount,
    unresolvedDateCount,
    isComplete: coverageStatus === "complete",
    labelId: buildCoverageLabelId(
      coverageStatus,
      linkedPostsCount,
      postsWithMetricsCount,
    ),
    metrics: metricBreakdown,
  };

  return {
    period: {
      period,
      from: fromWib,
      to: toWib,
      fromWib,
      toWib,
      daysCount,
      timezone: WIB_TIMEZONE,
    },
    totals: {
      linkedPostsCount,
      postsWithMetricsCount,
      views: metricTotals.views,
      likes: metricTotals.likes,
      comments: metricTotals.comments,
      shares: metricTotals.shares,
    },
    dailySeries,
    topPosts,
    coverage,
    coverageStatus,
    items: filteredItems,
  };
}
