import { extractTikTokVideoId } from "../../utils/analytics/aggregation.js";
import { CONTENT_EMBEDDING_VERSION, embedContent } from "./contentEmbedding.mjs";

export const CONTENT_HISTORY_MAX_RESULTS = 20;

export async function searchContentHistory(supabase, userId, { topic, limit = 3, threshold = 0.35 }, fetchMetrics, signal) {
  if (typeof topic !== "string" || !topic.trim() || topic.length > 300) {
    return { error: "Masukkan topik pencarian maksimal 300 karakter." };
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > CONTENT_HISTORY_MAX_RESULTS) {
    return { error: `Pilih jumlah hasil antara 1 dan ${CONTENT_HISTORY_MAX_RESULTS}.` };
  }
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    return { error: "Ambang kemiripan harus berupa angka antara 0 dan 1." };
  }

  const search = { method: "vector_search", limit, threshold };
  const { data: indexed, error: indexError } = await supabase.from("posts").select("id")
    .eq("user_id", userId).eq("content_embedding_version", CONTENT_EMBEDDING_VERSION)
    .limit(1).abortSignal(signal);
  if (indexError) throw indexError;
  if (!indexed.length) return { ...search, status: "index_empty", posts: [] };

  let query;
  try {
    query = await embedContent(topic, signal);
  } catch {
    signal?.throwIfAborted();
    return { ...search, status: "embedding_unavailable", posts: [] };
  }

  const { data: matches, error } = await supabase.rpc("match_post_content", {
    p_query: query,
    p_version: CONTENT_EMBEDDING_VERSION,
    p_limit: limit,
    p_threshold: threshold,
  }).abortSignal(signal);
  if (error) throw error;
  if (!matches.length) return { ...search, status: "no_relevant_posts", posts: [] };

  const results = matches.map(({ post, similarity }) => ({
    post: { ...post, url: `/dashboard/posts/${post.id}` },
    similarity,
    videoId: extractTikTokVideoId(post.video_url),
  }));
  const videoIds = [...new Set(results.map(result => result.videoId).filter(Boolean))];
  let report;
  if (videoIds.length) {
    try {
      report = await fetchMetrics(videoIds, signal);
    } catch {
      signal?.throwIfAborted();
    }
  }
  const videos = new Map((report?.videos ?? []).map(video => [video.id, video]));
  return {
    ...search,
    status: "ok",
    posts: results.map(({ post, similarity, videoId }) => {
      const video = videos.get(videoId);
      return {
        ...post,
        similarity,
        tiktok: {
          status: video ? "available" : videoId ? "unavailable" : "not_linked",
          published_at: video?.published_at ?? null,
          metrics: video?.metrics ?? null,
          fetched_at: video ? report.fetch_meta.fetched_at : null,
        },
      };
    }),
  };
}
