import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "../../lib/api/errors.js";
import { getPredictionText } from "./postSchema.js";

const TTL_MS = 60 * 60 * 1000;

function key() {
  const root = process.env.TIKTOK_TOKEN_ENCRYPTION_KEY;
  if (!root || Buffer.from(root, "base64").length !== 32)
    throw new ApiError(503, "PREDICTION_UNAVAILABLE", "Penyimpanan prediksi belum tersedia.");
  return createHmac("sha256", Buffer.from(root, "base64")).update("nobnob:post-prediction:v2").digest();
}

function captionHash(caption) {
  return createHash("sha256").update(caption).digest("base64url");
}

function signature(payload) {
  return createHmac("sha256", key()).update(payload).digest();
}

export function issuePredictionReceipt(userId, result) {
  const payload = Buffer.from(JSON.stringify({
    userId,
    expires: Date.now() + TTL_MS,
    duration: result.duration_seconds,
    count: result.hashtag_count,
    caption: captionHash(result.caption),
    target: result.scheduled_at,
    label: result.label,
    eligible: result.eligible_videos,
    comparison: result.comparison_video_count,
  })).toString("base64url");
  return payload + "." + signature(payload).toString("base64url");
}

export function readPredictionReceipt(receipt, userId, post) {
  const invalid = () => new ApiError(422, "PREDICTION_STALE", "Hasil prediksi sudah tidak sesuai. Hitung ulang sebelum menyimpan.");
  const [payload, proof, extra] = receipt.split(".");
  if (!payload || !proof || extra !== undefined || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]{43}$/.test(proof))
    throw invalid();
  if (!timingSafeEqual(signature(payload), Buffer.from(proof, "base64url"))) throw invalid();
  let data;
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); }
  catch { throw invalid(); }
  const text = getPredictionText(post.caption, post.hashtags);
  if (data.userId !== userId || Date.now() >= data.expires ||
      post.duration_seconds !== data.duration || text.hashtag_count !== data.count ||
      captionHash(text.caption) !== data.caption || (post.scheduled_at && Date.parse(post.scheduled_at) !== Date.parse(data.target)))
    throw invalid();
  return {
    status: "ready",
    label: data.label,
    scheduled_at: data.target,
    eligible_videos: data.eligible,
    ...(data.comparison !== undefined && { comparison_video_count: data.comparison }),
  };
}
