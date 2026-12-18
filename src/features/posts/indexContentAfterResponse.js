import { after } from "next/server";
import { CONTENT_EMBEDDING_VERSION, embedContent, postEmbeddingText } from "./contentEmbedding.mjs";

export function indexContentAfterResponse(supabase, postId) {
  after(async () => {
    try {
      const { data: post, error } = await supabase.from("posts")
        .select("title,content,caption,hashtags,content_embedding_revision,content_embedding_version")
        .eq("id", postId).maybeSingle();
      if (error) throw error;
      if (!post || post.content_embedding_version === CONTENT_EMBEDDING_VERSION) return;
      const vector = await embedContent(postEmbeddingText(post));
      const { error: storeError } = await supabase.rpc("store_post_content_embedding", {
        p_post_id: postId,
        p_revision: post.content_embedding_revision,
        p_version: CONTENT_EMBEDDING_VERSION,
        p_embedding: vector,
      });
      if (storeError) throw storeError;
    } catch (error) {
      console.warn("[post-content-index] gagal memperbarui indeks", { postId, code: error.code ?? error.name });
    }
  });
}
