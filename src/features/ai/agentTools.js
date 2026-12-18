import { createTool } from "react-agent-js";
import { accountsService } from "../accounts/server";
import { createPostsService } from "../posts/postsService";
import { CONTENT_HISTORY_MAX_RESULTS, searchContentHistory } from "../posts/contentHistory";
import { createPostSchema, updatePostSchema, idSchema, preparePost, toWibInput } from "../posts/postSchema";
import { compareContentIdeas, ideaComparisonInput, predict, PREDICTION_COMPARISON_COUNT } from "./agentPrediction";
import { getTrendingTopics, searchTrends } from "./trends";
import { createArticleReader, createWebSearch } from "./webResearch";
import { createAnalyticsService } from "../../utils/analytics/service";
import { extractTikTokVideoId } from "../../utils/analytics/aggregation";
import { isValidYmd, wibDateRangeToUtcBounds } from "../../utils/time/wib";

const string = { type: "string" };
const id = { type: "string", pattern: "^[a-fA-F0-9-]{36}$" };
const windowDate = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" };
const postFields = {
  title: { ...string, maxLength: 160 }, content: { ...string, maxLength: 3000 },
  caption: { ...string, maxLength: 1000 }, hashtags: { type: "array", maxItems: 15, items: { ...string, maxLength: 80 } },
  duration_seconds: { type: ["integer", "null"], minimum: 1, maximum: 359999 },
  scheduled_at: { type: ["string", "null"], description: "ISO 8601 dengan zona waktu +07:00" },
  status: { enum: ["draft", "scheduled", "uploaded"] },
};

export function buildAgentTools({ user, supabase }, onTool = () => {}) {
  const posts = createPostsService(supabase, user.id);
  const predictions = [];
  let proposal;
  let trendSource;
  let calls = 0;
  const searchWeb = createWebSearch();
  const searchLinks = new Set();
  const readArticle = createArticleReader();
  function tool(name, description, properties, required, needsApproval, execute) {
    return createTool({
      name, description, inputSchema: { type: "object", properties, required, additionalProperties: false },
      async execute(args, context) {
        context.signal?.throwIfAborted();
        if (++calls > 12) return { error: "Batas 12 panggilan tool tercapai." };
        if (needsApproval && proposal) return { error: "Satu usulan perubahan sudah disiapkan pada giliran ini." };
        const started = performance.now();
        try {
          return await execute(args, context.signal);
        } catch (error) {
          context.signal?.throwIfAborted();
          return { error: error.status && error.status < 500 ? error.message : "Data belum dapat diproses. Periksa isian atau coba lagi." };
        } finally {
          onTool(name, Math.round(performance.now() - started));
        }
      },
    });
  }
  async function propose(name, args) {
    const { post_id: postId, ...input } = args;
    const creating = name === "create_post";
    const previous = postId ? await posts.get(idSchema.parse(postId)) : null;
    const prepared = creating ? preparePost(createPostSchema.parse(input)) :
      name === "update_post" ? preparePost(updatePostSchema.parse(input), previous) : {};
    const { prediction: stalePrediction, ...changes } = prepared;
    if (creating && changes.status === "scheduled" && !(Date.parse(changes.scheduled_at) > Date.now())) {
      return { error: "Pilih jadwal unggah yang masih akan datang." };
    }
    const display = Object.fromEntries(Object.entries(changes).filter(([key, value]) =>
      previous ? JSON.stringify(value) !== JSON.stringify(previous[key]) : value !== null && value !== "",
    ));
    if (name === "update_post" && !Object.keys(display).length) return { error: "Tidak ada perubahan pada Post." };
    proposal = {
      tool: name, post_id: postId, version: previous?.updated_at,
      title: previous?.title ?? changes.title, changes, display,
      ...(stalePrediction && { invalidate_prediction: true }),
    };
    return { approval_required: true };
  }
  const tools = [
    tool("get_trending_topics", "Ambil topik Google Search Indonesia ketika pengguna meminta tren atau ide aktual.", {}, [], false,
      async (_, signal) => {
        const result = await getTrendingTopics(signal);
        if (result.topics?.length) trendSource = result.source_url;
        return result;
      }),
    tool("search_trends", "Cari topik spesifik di RSS Google Trends Indonesia yang sedang tersedia.",
      { query: { ...string, minLength: 1, maxLength: 100 } }, ["query"], false, async ({ query }, signal) => {
        if (typeof query !== "string" || !query.trim() || query.length > 100)
          return { error: "Masukkan kata kunci maksimal 100 karakter." };
        const result = await searchTrends(query, signal);
        if (!result.error) trendSource = result.source_url;
        return result;
      }),
    tool("search_information", "Cari artikel menggunakan feed Google News RSS Indonesia. Hasil berisi judul dan tautan. Gunakan kata kunci inti atau site: untuk membatasi penerbit.",
      { query: { ...string, minLength: 1, maxLength: 200 } }, ["query"], false, async ({ query }, signal) => {
        if (typeof query !== "string" || !query.trim() || query.length > 200)
          return { error: "Masukkan kata kunci maksimal 200 karakter." };
        const result = await searchWeb(query.trim(), signal);
        for (const { url } of result.results) searchLinks.add(url);
        return result;
      }),
    tool("read_web_page", "Baca artikel dari tautan hasil search_information dalam giliran ini. Coba tautan relevan lain jika gagal. Maksimal empat tautan atau dua artikel yang berhasil dibaca.",
      { url: { ...string, maxLength: 2048 } }, ["url"], false, async ({ url }, signal) => {
        if (!searchLinks.has(url)) return { error: "Gunakan URL dari hasil pencarian di giliran ini." };
        return readArticle(url, signal);
      }),
    tool("get_performance_summary", "Ringkas performa video tertaut untuk 7 hari, 30 hari, atau rentang tanggal inklusif dalam WIB. Untuk bulan, tahun, atau rentang tertentu, gunakan period custom dengan from dan to sesuai permintaan.",
      { period: { enum: ["7d", "30d", "custom"] }, from: windowDate, to: windowDate }, [], false,
      async ({ from, to, period = from || to ? "custom" : "30d" }, signal) => {
        const analytics = createAnalyticsService(supabase, user.id, {
          includeDailySeries: false,
          fetchLiveMetrics: ({ videoIds, signal: requestSignal }) =>
            accountsService(user.id).videoMetrics(videoIds, requestSignal),
        });
        const { data, meta } = await analytics.getReport({ period, ...(period === "custom" && { from, to }) }, new Date(), signal);
        return {
          period: data.period, totals: data.totals, coverage: data.coverage,
          top_posts: data.topPosts.slice(0, 5), fetched_at: meta.fetchedAt,
        };
      }),
    tool("search_posts", "Cari Post berdasarkan judul atau status.", { q: { ...string, maxLength: 160 }, status: { enum: ["all", "draft", "scheduled", "uploaded"] }, page: { type: "integer", minimum: 1 } }, [], false,
      async args => {
        const result = await posts.list(args);
        return { meta: result.meta, posts: result.data.map(({ id, title, status, scheduled_at }) => ({ id, title, status, scheduled_at })) };
      }),
    tool("search_content_history", "Cari Posts milik akun ini berdasarkan kemiripan makna topik. Pilih limit dan threshold sesuai kebutuhan. Hasil memuat isi Post dan statistik TikTok yang tersedia.",
      {
        topic: { ...string, minLength: 1, maxLength: 300 },
        limit: { type: "integer", minimum: 1, maximum: CONTENT_HISTORY_MAX_RESULTS, description: "Jumlah maksimum Post. Default 3." },
        threshold: { type: "number", minimum: 0, maximum: 1, description: "Kemiripan kosinus minimum. Default 0,35. Nilai lebih tinggi memperketat pencarian." },
      }, ["topic"], false,
      (args, signal) => searchContentHistory(supabase, user.id, args,
        (videoIds, requestSignal) => accountsService(user.id).videoMetrics(videoIds, requestSignal), signal)),
    tool("get_post", "Baca isi Post milik pengguna.", { post_id: id }, ["post_id"], false,
      async ({ post_id: postId }) => {
        const { prediction, ...post } = await posts.get(postId);
        return { ...post, prediction: prediction ? {
          label: prediction.label ?? null, status: prediction.status,
          comparison_video_count: prediction.comparison_video_count,
        } : null };
      }),
    tool("get_content_schedule", "Baca jadwal konten dalam rentang tanggal WIB inklusif, 30 Post per halaman. Jika ada next_page, gunakan rentang yang sama untuk mengambil halaman berikutnya.",
      { from: windowDate, to: windowDate, page: { type: "integer", minimum: 1 } }, ["from", "to"], false, async ({ from, to, page = 1 }, signal) => {
        if (!isValidYmd(from) || !isValidYmd(to) || from > to) return { error: "Masukkan rentang tanggal WIB yang valid (YYYY-MM-DD)." };
        const offset = (page - 1) * 30;
        if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(offset + 30)) return { error: "Nomor halaman tidak valid." };
        const { rangeStartUtcIso, rangeEndExclusiveUtcIso } = wibDateRangeToUtcBounds(from, to);
        const { data, error } = await supabase.from("posts").select("id,title,status,scheduled_at")
          .eq("user_id", user.id).neq("status", "draft").gte("scheduled_at", rangeStartUtcIso)
          .lt("scheduled_at", rangeEndExclusiveUtcIso).order("scheduled_at").order("id")
          .range(offset, offset + 30).abortSignal(signal);
        if (error) throw error;
        const hasMore = data.length > 30;
        return {
          posts: data.slice(0, 30).map(row => ({ ...row, scheduled_wib: toWibInput(row.scheduled_at) })),
          has_more: hasMore,
          next_page: hasMore ? page + 1 : null,
        };
      }),
    tool("get_content_performance", "Ambil statistik TikTok aktual untuk Post yang tertaut.",
      { post_id: id }, ["post_id"], false, async ({ post_id: postId }, signal) => {
        const post = await posts.get(postId);
        const videoId = extractTikTokVideoId(post.video_url);
        if (!videoId) return { error: "Post belum memiliki tautan TikTok yang valid." };
        const result = await accountsService(user.id).videoMetrics([videoId], signal);
        const video = result.videos.find(row => row.id === videoId);
        return video ? { title: post.title, stats: video.metrics, fetched_at: result.fetch_meta.fetched_at } :
          { error: "Video tidak ditemukan di akun TikTok terhubung." };
      }),
    tool("compare_content_ideas", "Nilai dan urutkan beberapa ide konten dengan classifier menggunakan histori akun dan jadwal yang sama. Skor dipakai untuk perbandingan internal.",
      ideaComparisonInput.properties, ideaComparisonInput.required, false,
      (args, signal) => compareContentIdeas(args, () => accountsService(user.id), signal)),
    tool("predict_content_performance", `Bandingkan skor ide dengan median skor model untuk ${PREDICTION_COMPARISON_COUNT} video terbaru yang memenuhi syarat dari histori akun TikTok terhubung. Video pembanding boleh belum ditautkan ke Posts. Kembalikan label dan jumlah video pembanding.`,
      { duration_seconds: { type: "integer", minimum: 10, maximum: 180 }, scheduled_wib: { type: "string", description: "YYYY-MM-DDTHH:MM dalam WIB" },
        caption: { ...string, maxLength: 4000 }, hashtags: { ...postFields.hashtags, description: "Daftar hashtag dari versi final. Hashtag yang belum ada di caption ditambahkan sebelum prediksi." } },
      ["duration_seconds", "scheduled_wib"], false, async (args, signal) => {
        const result = await predict(args, () => accountsService(user.id), signal);
        signal?.throwIfAborted();
        if (result.error) {
          predictions.push({ error: result.error });
        } else {
          const { label, duration_seconds, scheduled_at, hashtag_count, comparison_video_count } = result;
          predictions.push({ label, duration_seconds, scheduled_at, hashtag_count, comparison_video_count });
        }
        return result;
      }),
    tool("create_post", "Siapkan usulan untuk versi final saat pengguna meminta membuat atau menyimpan Post. Coba prediksi terlebih dahulu. Penyimpanan memerlukan persetujuan.",
      postFields, ["title", "status"], true, args => propose("create_post", args)),
    tool("update_post", "Siapkan usulan mengedit, menjadwalkan atau membatalkan jadwal Post.", { post_id: id, ...postFields }, ["post_id"], true, args => propose("update_post", args)),
    tool("delete_post", "Siapkan usulan menghapus Post yang disebut pengguna.", { post_id: id }, ["post_id"], true, args => propose("delete_post", args)),
  ];
  return { tools, predictions, getProposal: () => proposal, getTrendSource: () => trendSource };
}
