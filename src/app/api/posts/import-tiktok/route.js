import { requireUser } from "@/lib/auth/requireUser";
import { success, failure, readJson, verifyOrigin } from "@/lib/api/errors";
import { accountsService } from "@/features/accounts/server";
import { createPostsService } from "@/features/posts/postsService";
import { indexContentAfterResponse } from "@/features/posts/indexContentAfterResponse";

export async function POST(request) {
  try {
    verifyOrigin(request);
    const { supabase, user } = await requireUser();
    const post = await createPostsService(supabase, user.id).importVideo(
      await readJson(request),
      token => accountsService(user.id).resolveVideoSelection(token),
    );
    indexContentAfterResponse(supabase, post.id);
    return success(post, {}, 201);
  } catch (error) {
    return failure(error);
  }
}
