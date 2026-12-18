import { connection } from "next/server";
import { requireUser } from "@/lib/auth/requireUser";
import { success, failure, readJson, verifyOrigin } from "@/lib/api/errors";
import { startRemindersAfterResponse } from "@/features/reminders/start";
import { createPostsService } from "@/features/posts/postsService";
import { indexContentAfterResponse } from "@/features/posts/indexContentAfterResponse";

export async function GET(request, { params }) {
  await connection();
  try {
    const { supabase, user } = await requireUser();
    return success(
      await createPostsService(supabase, user.id).get((await params).id),
    );
  } catch (error) {
    return failure(error);
  }
}
export async function PATCH(request, { params }) {
  try {
    verifyOrigin(request);
    const { supabase, user } = await requireUser();
    const post = await createPostsService(supabase, user.id).patch((await params).id, await readJson(request));
    indexContentAfterResponse(supabase, post.id);
    if (post.status === "scheduled") startRemindersAfterResponse(user.id);
    return success(post);
  } catch (error) {
    return failure(error);
  }
}
export async function DELETE(request, { params }) {
  try {
    verifyOrigin(request);
    const { supabase, user } = await requireUser();
    return success(
      await createPostsService(supabase, user.id).remove((await params).id),
    );
  } catch (error) {
    return failure(error);
  }
}
