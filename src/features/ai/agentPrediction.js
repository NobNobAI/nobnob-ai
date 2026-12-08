import { createHash, randomUUID } from "node:crypto";
import { fromWibInput, getPredictionText } from "../posts/postSchema.js";

export const PREDICTION_COMPARISON_COUNT = 10;

const unavailable = () => ({ status: 503, code: "PREDICTION_UNAVAILABLE", error: "Model prediksi belum dapat diakses. Coba lagi nanti." });
const insufficient = () => ({
  status: 409, code: "PREDICTION_HISTORY_INSUFFICIENT",
  error: `Histori belum cukup. Prediksi memerlukan ${PREDICTION_COMPARISON_COUNT} video TikTok yang memenuhi syarat.`,
});
const pending = () => ({ status: 409, code: "PREDICTION_BASELINE_PENDING", error: "Skor pembanding sedang diproses. Coba hitung lagi sebentar lagi." });

function modelEndpoint(baseUrl, key) {
  if (!baseUrl || !key) return null;
  try {
    const url = new URL(baseUrl);
    const localHttp = url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.search || url.hash) return null;
    return url.href.replace(/\/$/, "") + "/predict-views-enriched";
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

async function score(endpoint, key, input, rates, signal) {
  const response = await fetch(endpoint, {
    method: "POST", redirect: "error",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    signal: AbortSignal.any([AbortSignal.timeout(12000), ...(signal ? [signal] : [])]),
    body: JSON.stringify({ ...input, ...rates }),
  });
  if ([401, 403].includes(response.status))
    return { ...unavailable(), error: "Otorisasi model prediksi gagal. Hubungi pengelola." };
  if (!response.ok) return unavailable();
  const result = await response.json();
  if (!Number.isSafeInteger(result.estimasi_views) || result.estimasi_views < 0 ||
      typeof result.model_version !== "string" || !result.model_version.trim() || result.model_version.length > 128) return unavailable();
  return { value: result.estimasi_views, version: result.model_version, warnings: result.warnings };
}

function comparisonInputs(history, endpoint) {
  if (history.coverage.status !== "complete")
    return { status: 409, code: "PREDICTION_HISTORY_INCOMPLETE", error: "Histori TikTok belum lengkap. Coba hitung ulang." };
  const { historical_like_rate, historical_comment_rate, historical_share_rate } = history.summary;
  const rates = { historical_like_rate, historical_comment_rate, historical_share_rate };
  if (Object.values(rates).some(rate => !Number.isFinite(rate) || rate < 0 || rate > 1)) return insufficient();

  const cutoff = Date.parse(history.coverage.before);
  const videos = history.videos.flatMap(video => {
    const timestamp = Date.parse(video.published_at);
    const text = getPredictionText(video.description || "");
    if (!Number.isFinite(timestamp) || timestamp >= cutoff || !Number.isInteger(video.duration_seconds) ||
        video.duration_seconds < 10 || video.duration_seconds > 180 || text.caption.length > 4000 || text.hashtag_count > 15) return [];
    return [{ id: video.id, timestamp, input: modelInput({
      duration_seconds: video.duration_seconds, ...text,
    }, timestamp) }];
  }).sort((left, right) => right.timestamp - left.timestamp || right.id.localeCompare(left.id))
    .slice(0, PREDICTION_COMPARISON_COUNT);
  if (videos.length < PREDICTION_COMPARISON_COUNT) return insufficient();
  const fingerprint = createHash("sha256").update(JSON.stringify([endpoint, rates, videos])).digest("hex");
  return { videos, rates, fingerprint };
}

async function comparisonBaseline(account, epoch, inputs, endpoint, key, signal, expectedVersion = null) {
  const lease = randomUUID();
  const state = await account.claimPredictionBaseline(epoch, inputs.fingerprint, expectedVersion, lease);
  if (state.status === "ready") return state.baseline;
  if (state.status !== "claimed") return pending();
  let saved = false;
  try {
    const scores = await Promise.all(inputs.videos.map(async video => {
      try {
        return await score(endpoint, key, video.input, inputs.rates, signal);
      } catch {
        return unavailable();
      }
    }));
    signal?.throwIfAborted();
    const failure = scores.find(result => result.error);
    if (failure) return { ...failure, error: "Skor pembanding gagal dihitung. " + failure.error };
    const version = expectedVersion ?? scores[0].version;
    if (scores.some(result => result.version !== version))
      return { ...pending(), error: "Versi model berubah saat skor pembanding dihitung. Coba hitung lagi." };

    const sorted = scores.map(result => result.value).sort((left, right) => left - right);
    const center = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[center] : (sorted[center - 1] + sorted[center]) / 2;
    const baseline = {
      fingerprint: inputs.fingerprint, median, count: sorted.length, rates: inputs.rates, model_version: version,
    };
    saved = await account.finishPredictionBaseline(epoch, lease, baseline);
    return saved ? baseline : pending();
  } finally {
    if (!saved) await account.finishPredictionBaseline(epoch, lease, null).catch(() => {});
  }
}

export async function preparePredictionBaseline(account, history, signal,
  baseUrl = process.env.AI_PREDICTION_BASE_URL, apiKey = process.env.AI_PREDICTION_API_KEY) {
  try {
    const key = apiKey?.trim();
    const endpoint = modelEndpoint(baseUrl, key);
    const inputs = comparisonInputs(history, endpoint);
    const result = inputs.error ? inputs : endpoint
      ? await comparisonBaseline(account, history.epoch, inputs, endpoint, key, signal)
      : unavailable();
    if (result.error) return { status: result.code, message: result.error };
    return { status: "ready", comparison_video_count: result.count };
  } catch {
    signal?.throwIfAborted();
    return { status: "PREDICTION_UNAVAILABLE", message: "Skor pembanding belum dapat disiapkan. Coba lagi nanti." };
  }
}

export async function predict(
  input, getAccount, signal, baseUrl = process.env.AI_PREDICTION_BASE_URL,
  apiKey = process.env.AI_PREDICTION_API_KEY,
) {
  const key = apiKey?.trim();
  const endpoint = modelEndpoint(baseUrl, key);
  if (!endpoint) return unavailable();
  const target = fromWibInput(input.scheduled_wib);
  if (!target || Date.parse(target) <= Date.now()) return { error: "Isi waktu rencana unggah yang masih akan datang (WIB)." };
  const text = getPredictionText(input.caption ?? "", input.hashtags);
  if (text.hashtag_count > 15) return { error: "Gunakan maksimal 15 hashtag." };
  if (text.caption.length > 4000) return { error: "Gabungan caption dan hashtag maksimal 4.000 karakter." };
  if (input.hashtag_count !== undefined && input.hashtag_count !== text.hashtag_count)
    return { error: "Jumlah hashtag tidak sesuai dengan caption. Muat ulang halaman dan hitung lagi." };
  let account, history;
  try {
    account = getAccount();
    history = await account.history(new Date(target), signal);
  } catch (error) {
    signal?.throwIfAborted();
    return { status: error.status === 409 ? 409 : 503, error: error.status === 409 ? "Hubungkan akun TikTok sebelum menghitung prediksi." : "Histori TikTok belum dapat diambil." };
  }
  const inputs = comparisonInputs(history, endpoint);
  if (inputs.error) return inputs;
  try {
    let baseline = await comparisonBaseline(account, history.epoch, inputs, endpoint, key, signal);
    if (baseline.error) return baseline;
    const result = await score(endpoint, key, modelInput({ duration_seconds: input.duration_seconds, ...text }, target), baseline.rates, signal);
    if (result.error) return result;
    if (result.version !== baseline.model_version) {
      baseline = await comparisonBaseline(account, history.epoch, inputs, endpoint, key, signal, result.version);
      if (baseline.error) return baseline;
    }
    const scaledScore = result.value * 10;
    const label = scaledScore > baseline.median * 11 ? "Berpotensi Naik"
      : scaledScore < baseline.median * 9 ? "Berpotensi Turun" : "Berpotensi Stabil";
    return {
      duration_seconds: input.duration_seconds, scheduled_at: target,
      ...text,
      label, eligible_videos: history.summary.eligible_videos, comparison_video_count: baseline.count,
      warnings: Array.isArray(result.warnings)
        ? [...new Set(result.warnings.filter(warning => typeof warning === "string").map(warning => warning.slice(0, 300)))].slice(0, 4)
        : [],
    };
  } catch (error) {
    signal?.throwIfAborted();
    if (error.code === "TIKTOK_CONNECTION_CHANGED")
      return { status: 409, error: "Koneksi TikTok berubah. Muat ulang dan coba lagi." };
    return unavailable();
  }
}
