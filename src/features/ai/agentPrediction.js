import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { fromWibInput, getPredictionText } from "../posts/postSchema.js";

export const PREDICTION_COMPARISON_COUNT = 10;

const unavailable = () => ({
  status: 503,
  code: "PREDICTION_UNAVAILABLE",
  error: "Model prediksi belum dapat diakses. Coba lagi nanti.",
});
const insufficient = (count) => ({
  status: 409,
  code: "PREDICTION_HISTORY_INSUFFICIENT",
  error: `Ada ${count} video yang bisa dijadikan pembanding. Prediksi tersedia setelah ada ${PREDICTION_COMPARISON_COUNT} video publik yang memenuhi syarat, termasuk durasi 10–180 detik.`,
});
const pending = () => ({
  status: 409,
  code: "PREDICTION_BASELINE_PENDING",
  error: "Skor pembanding sedang diproses. Coba hitung lagi sebentar lagi.",
});

function modelEndpoint(baseUrl, key, path = "/predict-views-enriched") {
  if (!baseUrl || !key) return null;
  try {
    const url = new URL(baseUrl);
    const localHttp =
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !localHttp) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    return url.href.replace(/\/$/, "") + path;
  } catch {
    return null;
  }
}

function modelInput(input, target) {
  const local = new Date(target);
  local.setUTCHours(local.getUTCHours() + 7);
  return {
    durasi_detik: input.duration_seconds,
    jam_upload: local.getUTCHours(),
    hari_upload: (local.getUTCDay() + 6) % 7,
    jumlah_hashtag: input.hashtag_count,
    caption: input.caption ?? "",
  };
}

function requestPrediction(endpoint, key, payload, signal) {
  return fetch(endpoint, {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    signal: AbortSignal.any([
      AbortSignal.timeout(12000),
      ...(signal ? [signal] : []),
    ]),
    body: JSON.stringify(payload),
  });
}

async function score(endpoint, key, input, rates, signal) {
  const response = await requestPrediction(
    endpoint,
    key,
    { ...input, ...rates },
    signal,
  );
  if ([401, 403].includes(response.status))
    return {
      ...unavailable(),
      error: "Otorisasi model prediksi gagal. Hubungi pengelola.",
    };
  if (!response.ok) return unavailable();
  const result = await response.json();
  if (
    !Number.isSafeInteger(result.estimasi_views) ||
    result.estimasi_views < 0 ||
    typeof result.model_version !== "string" ||
    !result.model_version.trim() ||
    result.model_version.length > 128
  )
    return unavailable();
  return {
    value: result.estimasi_views,
    version: result.model_version,
    warnings: result.warnings,
  };
}

const ideaComparisonSchema = z.strictObject({
  scheduled_at: z.iso
    .datetime({ offset: true })
    .describe(
      "Waktu rencana unggah untuk semua ide, ISO 8601 dengan zona waktu. Gunakan +07:00 untuk WIB.",
    ),
  ideas: z
    .array(
      z.strictObject({
        id: z.string().trim().min(1).max(40),
        title: z.string().trim().min(1).max(160),
        duration_seconds: z.number().int().min(10).max(180),
        caption: z.string().max(2200).describe("Caption, termasuk hashtag."),
      }),
    )
    .min(2)
    .max(10),
});
export const ideaComparisonInput = z.toJSONSchema(ideaComparisonSchema, {
  override({ jsonSchema }) {
    // react-agent-js uses AJV without the date-time format plugin.
    if (jsonSchema.format === "date-time") delete jsonSchema.format;
  },
});

const classifierMetrics = ["views", "likes", "comments", "shares"];

export async function compareContentIdeas(
  args,
  getAccount,
  signal,
  baseUrl = process.env.AI_PREDICTION_BASE_URL,
  apiKey = process.env.AI_PREDICTION_API_KEY,
) {
  signal?.throwIfAborted();
  const parsed = ideaComparisonSchema.safeParse(args);
  if (!parsed.success)
    return {
      error:
        "Masukkan 2–10 ide dengan caption, durasi 10–180 detik, dan satu jadwal unggah yang valid.",
    };
  const { scheduled_at, ideas } = parsed.data;
  const target = new Date(scheduled_at);
  if (!(target.getTime() > Date.now()))
    return { error: "Pilih waktu rencana unggah yang masih akan datang." };
  if (new Set(ideas.map((idea) => idea.id)).size !== ideas.length)
    return { error: "Gunakan ID yang berbeda untuk setiap ide." };

  const key = apiKey?.trim();
  const endpoint = modelEndpoint(baseUrl, key, "/predict-high-views");
  if (!endpoint)
    return {
      status: "unavailable",
      history_source: null,
      ranking: [],
      unscored: ideas.map(({ id }) => ({
        id,
        reason: "Model pembanding belum tersedia.",
      })),
    };

  let videos = [];
  try {
    const history = await getAccount().history(target, signal);
    if (history.coverage.status === "complete") {
      videos = history.videos
        .filter(
          ({ published_at, metrics }) =>
            Date.parse(published_at) < target.getTime() &&
            metrics.views > 0 &&
            classifierMetrics.every(
              (metric) =>
                Number.isSafeInteger(metrics[metric]) && metrics[metric] >= 0,
            ),
        )
        .sort(
          (a, b) =>
            Date.parse(b.published_at) - Date.parse(a.published_at) ||
            b.id.localeCompare(a.id),
        )
        .slice(0, 500)
        .map(({ metrics }) =>
          Object.fromEntries(
            classifierMetrics.map((metric) => [metric, metrics[metric]]),
          ),
        );
    }
  } catch {
    signal?.throwIfAborted();
  }
  const results = await Promise.all(
    ideas.map(async (idea) => {
      const { id } = idea;
      const text = getPredictionText(idea.caption);
      if (text.hashtag_count > 15)
        return { id, reason: "Gunakan maksimal 15 hashtag unik." };
      try {
        const response = await requestPrediction(
          endpoint,
          key,
          {
            ...modelInput(
              { duration_seconds: idea.duration_seconds, ...text },
              target,
            ),
            ...(videos.length && { riwayat_video: videos }),
          },
          signal,
        );
        if (response.ok) {
          const { probabilitas_views_tinggi: score, history } =
            await response.json();
          if (
            history?.historical_median_views_used === true &&
            Number.isFinite(score) &&
            score >= 0 &&
            score <= 1
          )
            return { id, score };
        }
      } catch {
        signal?.throwIfAborted();
      }
      return { id, reason: "Skor model belum dapat diperoleh." };
    }),
  );
  signal?.throwIfAborted();
  const ranking = results
    .filter((result) => "score" in result)
    .sort((a, b) => b.score - a.score);
  const unscored = results.filter((result) => "reason" in result);
  return {
    status: !ranking.length
      ? "unavailable"
      : unscored.length
        ? "partial"
        : "complete",
    history_source: videos.length ? "tiktok_account" : "training_default",
    ranking,
    unscored,
  };
}

function comparisonInputs(history, endpoint) {
  if (history.coverage.status !== "complete")
    return {
      status: 409,
      code: "PREDICTION_HISTORY_INCOMPLETE",
      error: "Daftar video TikTok belum selesai dimuat. Muat ulang daftar video di menu Accounts, lalu hitung prediksi lagi.",
    };
  if (!history.videos.length)
    return {
      status: 409,
      code: "PREDICTION_HISTORY_EMPTY",
      error: "Prediksi bisa dihitung setelah ada 10 video publik yang memenuhi syarat di akun TikTok ini. Kamu bisa melihat daftar videonya di menu Accounts.",
    };

  const {
    historical_like_rate,
    historical_comment_rate,
    historical_share_rate,
  } = history.summary;
  const rates = {
    historical_like_rate,
    historical_comment_rate,
    historical_share_rate,
  };
  if (
    Object.values(rates).some(
      (rate) => !Number.isFinite(rate) || rate < 0 || rate > 1,
    )
  )
    return {
      status: 409,
      code: "PREDICTION_HISTORY_INSUFFICIENT",
      error: "Statistik video TikTok belum cukup. Muat ulang daftar video di menu Accounts, lalu coba lagi.",
    };

  const cutoff = Date.parse(history.coverage.before);
  const videos = history.videos
    .flatMap((video) => {
      const timestamp = Date.parse(video.published_at);
      const text = getPredictionText(video.description || "");
      if (
        !Number.isFinite(timestamp) ||
        timestamp >= cutoff ||
        !Number.isInteger(video.duration_seconds) ||
        video.duration_seconds < 10 ||
        video.duration_seconds > 180 ||
        text.caption.length > 4000 ||
        text.hashtag_count > 15
      )
        return [];
      return [
        {
          id: video.id,
          timestamp,
          input: modelInput(
            {
              duration_seconds: video.duration_seconds,
              ...text,
            },
            timestamp,
          ),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.timestamp - left.timestamp || right.id.localeCompare(left.id),
    )
    .slice(0, PREDICTION_COMPARISON_COUNT);
  if (videos.length < PREDICTION_COMPARISON_COUNT) return insufficient(videos.length);
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([endpoint, rates, videos]))
    .digest("hex");
  return { videos, rates, fingerprint };
}

async function comparisonBaseline(
  account,
  epoch,
  inputs,
  endpoint,
  key,
  signal,
  expectedVersion = null,
  onProgress,
) {
  const lease = randomUUID();
  const state = await account.claimPredictionBaseline(
    epoch,
    inputs.fingerprint,
    expectedVersion,
    lease,
  );
  if (state.status === "ready") {
    onProgress?.({ stage: "baseline_ready", total: state.baseline.count });
    return state.baseline;
  }
  if (state.status !== "claimed") return pending();
  let saved = false;
  try {
    const total = inputs.videos.length;
    let completed = 0;
    onProgress?.({ stage: "scoring_history", completed, total });
    const scores = await Promise.all(
      inputs.videos.map(async (video) => {
        try {
          const result = await score(endpoint, key, video.input, inputs.rates, signal);
          if (!result.error && !signal?.aborted) {
            completed++;
            onProgress?.({ stage: "scoring_history", completed, total });
          }
          return result;
        } catch {
          return unavailable();
        }
      }),
    );
    signal?.throwIfAborted();
    const failure = scores.find((result) => result.error);
    if (failure)
      return {
        ...failure,
        error: "Skor pembanding gagal dihitung. " + failure.error,
      };
    const version = expectedVersion ?? scores[0].version;
    if (scores.some((result) => result.version !== version))
      return {
        ...pending(),
        error:
          "Versi model berubah saat skor pembanding dihitung. Coba hitung lagi.",
      };

    const sorted = scores
      .map((result) => result.value)
      .sort((left, right) => left - right);
    const center = Math.floor(sorted.length / 2);
    const median =
      sorted.length % 2
        ? sorted[center]
        : (sorted[center - 1] + sorted[center]) / 2;
    const baseline = {
      fingerprint: inputs.fingerprint,
      median,
      count: sorted.length,
      rates: inputs.rates,
      model_version: version,
    };
    saved = await account.finishPredictionBaseline(epoch, lease, baseline);
    return saved ? baseline : pending();
  } finally {
    if (!saved)
      await account
        .finishPredictionBaseline(epoch, lease, null)
        .catch(() => {});
  }
}

export async function preparePredictionBaseline(
  account,
  history,
  signal,
  baseUrl = process.env.AI_PREDICTION_BASE_URL,
  apiKey = process.env.AI_PREDICTION_API_KEY,
) {
  try {
    const key = apiKey?.trim();
    const endpoint = modelEndpoint(baseUrl, key);
    const inputs = comparisonInputs(history, endpoint);
    const result = inputs.error
      ? inputs
      : endpoint
        ? await comparisonBaseline(
            account,
            history.epoch,
            inputs,
            endpoint,
            key,
            signal,
          )
        : unavailable();
    if (result.error) return { status: result.code, message: result.error };
    return { status: "ready", comparison_video_count: result.count };
  } catch {
    signal?.throwIfAborted();
    return {
      status: "PREDICTION_UNAVAILABLE",
      message: "Skor pembanding belum dapat disiapkan. Coba lagi nanti.",
    };
  }
}

export async function predict(
  input,
  getAccount,
  signal,
  baseUrl = process.env.AI_PREDICTION_BASE_URL,
  apiKey = process.env.AI_PREDICTION_API_KEY,
  onProgress,
) {
  const key = apiKey?.trim();
  const endpoint = modelEndpoint(baseUrl, key);
  if (!endpoint) return unavailable();
  const target = fromWibInput(input.scheduled_wib);
  if (!target || Date.parse(target) <= Date.now())
    return { error: "Isi waktu rencana unggah yang masih akan datang (WIB)." };
  const text = getPredictionText(input.caption ?? "", input.hashtags);
  if (text.hashtag_count > 15) return { error: "Gunakan maksimal 15 hashtag." };
  if (text.caption.length > 4000)
    return { error: "Gabungan caption dan hashtag maksimal 4.000 karakter." };
  if (
    input.hashtag_count !== undefined &&
    input.hashtag_count !== text.hashtag_count
  )
    return {
      error:
        "Jumlah hashtag tidak sesuai dengan caption. Muat ulang halaman dan hitung lagi.",
    };
  let account, history;
  try {
    onProgress?.({ stage: "loading_history" });
    account = getAccount();
    history = await account.history(new Date(target), signal);
  } catch (error) {
    signal?.throwIfAborted();
    return {
      status: error.status === 409 ? 409 : 503,
      error:
        error.status === 409
          ? "Hubungkan akun TikTok di menu Accounts, lalu kembali untuk menghitung prediksi."
          : "Daftar video TikTok belum bisa dimuat. Periksa akun terhubung, lalu coba lagi.",
    };
  }
  const inputs = comparisonInputs(history, endpoint);
  if (inputs.error) return inputs;
  try {
    let baseline = await comparisonBaseline(
      account,
      history.epoch,
      inputs,
      endpoint,
      key,
      signal,
      null,
      onProgress,
    );
    if (baseline.error) return baseline;
    onProgress?.({ stage: "scoring_draft" });
    const result = await score(
      endpoint,
      key,
      modelInput({ duration_seconds: input.duration_seconds, ...text }, target),
      baseline.rates,
      signal,
    );
    if (result.error) return result;
    if (result.version !== baseline.model_version) {
      baseline = await comparisonBaseline(
        account,
        history.epoch,
        inputs,
        endpoint,
        key,
        signal,
        result.version,
        onProgress,
      );
      if (baseline.error) return baseline;
    }
    const scaledScore = result.value * 10;
    const label =
      scaledScore > baseline.median * 11
        ? "Berpotensi Naik"
        : scaledScore < baseline.median * 9
          ? "Berpotensi Turun"
          : "Berpotensi Stabil";
    return {
      duration_seconds: input.duration_seconds,
      scheduled_at: target,
      ...text,
      label,
      eligible_videos: history.summary.eligible_videos,
      comparison_video_count: baseline.count,
      warnings: Array.isArray(result.warnings)
        ? [
            ...new Set(
              result.warnings
                .filter((warning) => typeof warning === "string")
                .map((warning) => warning.slice(0, 300)),
            ),
          ].slice(0, 4)
        : [],
    };
  } catch (error) {
    signal?.throwIfAborted();
    if (error.code === "TIKTOK_CONNECTION_CHANGED")
      return {
        status: 409,
        error: "Koneksi TikTok berubah. Muat ulang dan coba lagi.",
      };
    return unavailable();
  }
}
