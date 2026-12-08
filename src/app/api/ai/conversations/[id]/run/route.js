import { z } from "zod";
import { requireUser } from "@/lib/auth/requireUser";
import { ApiError, failure, readJson, verifyOrigin } from "@/lib/api/errors";
import { createAgentRepository } from "@/features/ai/agentRepository";
import { startRemindersAfterResponse } from "@/features/reminders/start";
import { runAgent } from "@/features/ai/agentRun";

const agentErrors = {
  MAX_STEPS: { code: "AI_STEP_LIMIT", message: "AI mencapai batas langkah sebelum menyelesaikan jawaban. Coba lagi." },
  INCOMPLETE_RESPONSE: { code: "AI_INCOMPLETE_RESPONSE", message: "Penyedia AI mengirim jawaban yang belum lengkap. Coba lagi." },
  PROVIDER_ERROR: { code: "AI_PROVIDER_ERROR", message: "Terjadi gangguan saat memproses jawaban penyedia AI. Coba lagi." },
};

export async function POST(request, { params }) {
  try {
    verifyOrigin(request);
    const context = await requireUser();
    const id = z.uuid().parse((await params).id);
    const { message_id: messageId, attempt_id: attemptId } = z.object({
      message_id: z.uuid(), attempt_id: z.uuid().optional(),
    }).strict().parse(await readJson(request));
    const repository = createAgentRepository(context.user.id, id, messageId);
    const run = new AbortController();
    const signal = AbortSignal.any([request.signal, run.signal]);
    const lease = attemptId ?? crypto.randomUUID();
    request.signal.throwIfAborted();
    const turn = await repository.claim(lease);
    const requestId = crypto.randomUUID();
    const encoder = new TextEncoder();
    let closed = false;
    const stream = new ReadableStream({
      async start(controller) {
        function send(type, data) {
          if (!closed) controller.enqueue(encoder.encode("event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n"));
        }
        const started = performance.now();
        const metrics = { first_progress_ms: null, model_ms: [], tools: [], retries: 0 };
        const progress = () => { metrics.first_progress_ms ??= Math.round(performance.now() - started); };
        let pending = "";
        let visible = "";
        const commentary = [];
        let checkpointTimer;
        let checkpoint = Promise.resolve();

        async function saveVisibleText() {
          const text = [...commentary, visible].filter(Boolean).join("\n\n");
          if (!await repository.checkpoint(lease, text)) throw leaseError;
          progress();
        }

        function flush() {
          clearTimeout(checkpointTimer);
          checkpointTimer = undefined;
          const text = pending;
          pending = "";
          if (text) checkpoint = checkpoint.then(async () => {
            if (signal.aborted) return;
            visible += text;
            await saveVisibleText();
            send("delta", { text });
          }).catch(error => run.abort(error));
          return checkpoint;
        }

        function queueText(text) {
          pending += text;
          checkpointTimer ??= setTimeout(flush, 200);
        }

        function resetText() {
          clearTimeout(checkpointTimer);
          checkpointTimer = undefined;
          pending = "";
          checkpoint = checkpoint.then(async () => {
            if (signal.aborted) return;
            const hadDraft = Boolean(visible);
            visible = "";
            if (hadDraft && commentary.length) await saveVisibleText();
            send("reset", {});
          }).catch(error => run.abort(error));
        }

        function queueCommentary(text) {
          clearTimeout(checkpointTimer);
          checkpointTimer = undefined;
          pending = "";
          checkpoint = checkpoint.then(async () => {
            if (signal.aborted) return;
            visible = "";
            commentary.push(text);
            await saveVisibleText();
            send("commentary", { text });
          }).catch(error => run.abort(error));
        }

        const heartbeat = setInterval(() => {
          if (!closed) controller.enqueue(encoder.encode(": heartbeat\n\n"));
        }, 10000);
        const leaseError = new ApiError(503, "AI_LEASE_LOST", "Koneksi ke penyimpanan AI terputus. Coba lagi.");
        let renewal;
        function scheduleRenewal() {
          renewal = setTimeout(async () => {
            try {
              if (!await repository.renew(lease)) throw leaseError;
              if (!signal.aborted) scheduleRenewal();
            } catch {
              run.abort(leaseError);
            }
          }, 20000);
        }
        if (!turn.replay) scheduleRenewal();
        try {
          signal.throwIfAborted();
          send("status", { tool: "waiting_model" });
          const result = turn.replay ?? await runAgent({
            context, repository, turn, lease, signal,
            onStep: tool => {
              if (tool !== "waiting_model") progress();
              send("status", { tool });
            },
            onDelta: queueText,
            onReset: resetText,
            onCommentary: queueCommentary,
            onRetry: ({ attempt, maxAttempts }) => {
              metrics.retries++;
              send("status", { tool: "retry_provider", attempt, maxAttempts });
            },
            onModel: duration => metrics.model_ms.push(duration),
            onTool: (tool, duration) => metrics.tools.push({ tool, ms: duration }),
            flushText: flush,
          });
          await flush();
          send("done", result);
          if (turn.proposal) startRemindersAfterResponse(context.user.id);
        } catch (error) {
          await flush();
          await repository.fail(lease).catch(() => {});
          const publicError = [run.signal.reason, error, error?.cause].find(cause => cause instanceof ApiError);
          const problem = publicError ?? (Object.hasOwn(agentErrors, error?.code) ? agentErrors[error.code] : {
            code: "AI_RUN_FAILED", message: "AI belum dapat menjawab. Coba lagi.",
          });
          console.warn("AI Studio run failed", { requestId, code: problem.code });
          send("error", { code: problem.code, message: problem.message, requestId });
        } finally {
          clearInterval(heartbeat);
          clearTimeout(checkpointTimer);
          run.abort();
          if (!turn.replay) console.info("AI Studio timing", metrics);
          clearTimeout(renewal);
          if (!closed) controller.close();
        }
      },
      cancel() {
        closed = true;
        run.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "private, no-cache, no-store, no-transform",
        "X-Accel-Buffering": "no",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    return failure(error);
  }
}
