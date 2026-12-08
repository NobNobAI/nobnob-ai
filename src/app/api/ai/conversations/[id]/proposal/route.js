import { z } from "zod";
import { requireUser } from "@/lib/auth/requireUser";
import { failure, readJson, success, verifyOrigin } from "@/lib/api/errors";
import { startRemindersAfterResponse } from "@/features/reminders/start";
import { createAgentRepository } from "@/features/ai/agentRepository";

export async function POST(request, { params }) {
  try {
    verifyOrigin(request);
    const { user } = await requireUser();
    const id = z.uuid().parse((await params).id);
    const { proposal_id: proposalId, action } = z.object({
      proposal_id: z.uuid(),
      action: z.enum(["approve", "cancel"]),
    }).strict().parse(await readJson(request));
    const result = await createAgentRepository(user.id, id).decideProposal(proposalId, action);
    if (action === "approve") startRemindersAfterResponse(user.id);
    return success(result);
  } catch (error) {
    return failure(error);
  }
}
