import { z } from "zod";
import { requireUser } from "@/lib/auth/requireUser";
import { failure, readJson, success, verifyOrigin } from "@/lib/api/errors";
import { startRemindersAfterResponse } from "@/features/reminders/start";
import { createAgentRepository } from "@/features/ai/agentRepository";
import { indexContentAfterResponse } from "@/features/posts/indexContentAfterResponse";

export async function POST(request, { params }) {
  try {
    verifyOrigin(request);
    const { supabase, user } = await requireUser();
    const id = z.uuid().parse((await params).id);
    const { proposal_id: proposalId, action } = z.object({
      proposal_id: z.uuid(),
      action: z.enum(["approve", "cancel"]),
    }).strict().parse(await readJson(request));
    const { indexing_post_id: postId, ...result } = await createAgentRepository(user.id, id).decideProposal(proposalId, action);
    if (postId) indexContentAfterResponse(supabase, postId);
    if (action === "approve") startRemindersAfterResponse(user.id);
    return success(result);
  } catch (error) {
    return failure(error);
  }
}
