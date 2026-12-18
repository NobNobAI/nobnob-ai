import { extractTikTokVideoId } from "../../utils/analytics/aggregation.js";
import { CONTENT_EMBEDDING_VERSION, embedContent } from "./contentEmbedding.mjs";

export async function searchContentHistory(supabase, userId, topic, fetchMetrics, signal) {
  if (typeof topic !== "string" || !topic.trim() || topic.length > 300) {
    return { error: "Masukkan topik pencarian maksimal 300 karakter." };
  }

  const method = "vector_search";
  const { data: indexed, error: indexError } = await supabase.from("posts").select("id")
    .eq("user_id", userId).eq("content_embedding_version", CONTENT_EMBEDDING_VERSION)
    .limit(1).abortSignal(signal);
  if (indexError) throw indexError;
  if (!indexed.length) return { method, status: "index_empty", posts: [] };

  let query;
  try {
    query = await embedContent(topic, signal);
  } catch {
    signal?.throwIfAborted();
    return { method, status: "embedding_unavailable", posts: [] };
  }

  const { data: matches, error } = await supabase.rpc("match_post_content", {
    p_query: query,
    p_version: CONTENT_EMBEDDING_VERSION,
  }).abortSignal(signal);
  if (error) throw error;
  if (!matches.length) return { method, status: "no_relevant_posts", posts: [] };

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
    method,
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
