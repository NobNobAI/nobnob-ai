import { connection } from "next/server";
import { requireUser } from "@/lib/auth/requireUser";
import { success, failure, readJson, verifyOrigin } from "@/lib/api/errors";
import { startRemindersAfterResponse } from "@/features/reminders/start";
import { createPostsService } from "@/features/posts/postsService";
import { indexContentAfterResponse } from "@/features/posts/indexContentAfterResponse";

export async function GET(request) {
  await connection();
  try {
    const { supabase, user } = await requireUser();
    const result = await createPostsService(supabase, user.id).list(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return success(result.data, result.meta);
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request) {
  try {
    verifyOrigin(request);
    const { supabase, user } = await requireUser();
    const post = await createPostsService(supabase, user.id).create(await readJson(request));
    indexContentAfterResponse(supabase, post.id);
    if (post.status === "scheduled") startRemindersAfterResponse(user.id);
    return success(post, {}, 201);
  } catch (error) {
    return failure(error);
  }
}
