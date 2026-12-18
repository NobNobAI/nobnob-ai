import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { requireUser } from "@/lib/auth/requireUser";
import { failure, readJson, success, verifyOrigin } from "@/lib/api/errors";
import { createAgentRepository } from "@/features/ai/agentRepository";

export async function POST(request, { params }) {
  try {
    verifyOrigin(request);
    const { user } = await requireUser();
    const id = z.uuid().parse((await params).id);
    const { message_id, attempt_id } = z.object({ message_id: z.uuid(), attempt_id: z.uuid() })
      .strict().parse(await readJson(request));
    const repository = createAgentRepository(user.id, id, message_id);
    for (let attempt = 0; ; attempt++) {
      const result = await repository.stop(attempt_id, true);
      if (result.status !== "not_running" || attempt === 3) return success(result);
      await delay(150, undefined, { signal: request.signal });
    }
  } catch (error) {
    return failure(error);
  }
}
