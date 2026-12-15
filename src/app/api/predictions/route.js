import { z } from "zod";
import { requireUser } from "@/lib/auth/requireUser";
import { ApiError, failure, readJson, success, verifyOrigin } from "@/lib/api/errors";
import { accountsService } from "@/features/accounts/server";
import { predict } from "@/features/ai/agentPrediction";
import { issuePredictionReceipt } from "@/features/posts/predictionReceipt";
import { fromWibInput } from "@/features/posts/postSchema";

const inputSchema = z.object({
  duration_seconds: z.number().int().min(10, "Durasi minimal 10 detik.").max(180, "Durasi maksimal 180 detik."),
  scheduled_wib: z.string().refine(value => {
    try { return Date.parse(fromWibInput(value)) > Date.now(); }
    catch { return false; }
  }, "Isi rencana upload yang masih akan datang (WIB)."),
  hashtag_count: z.number().int().min(0).max(15, "Gunakan maksimal 15 hashtag."),
  caption: z.string().max(4000, "Gabungan caption dan hashtag maksimal 4.000 karakter."),
}).strict();

export const maxDuration = 60;

async function calculate(input, userId, signal, onProgress) {
  const result = await predict(
    input,
    () => accountsService(userId),
    signal,
    undefined,
    undefined,
    onProgress,
  );
  if (result.error)
    throw new ApiError(result.status ?? 422, result.code ?? "PREDICTION_UNAVAILABLE", result.error);
  return {
    label: result.label,
    comparison_video_count: result.comparison_video_count,
    receipt: issuePredictionReceipt(userId, result),
  };
}

function streamPrediction(request, input, userId) {
  const lifetime = new AbortController();
  const signal = AbortSignal.any([request.signal, lifetime.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function emit(event) {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      }

      try {
        const data = await calculate(input, userId, signal, progress => emit({ progress }));
        emit({ data });
      } catch (error) {
        if (!signal.aborted) emit(await failure(error).json());
      } finally {
        if (!lifetime.signal.aborted) controller.close();
      }
    },
    cancel() { lifetime.abort(); },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      Vary: "Accept",
    },
  });
}

export async function POST(request) {
  try {
    verifyOrigin(request);
    const { user } = await requireUser();
    const input = inputSchema.parse(await readJson(request));
    if (request.headers.get("accept")?.split(",").some(type => type.trim() === "application/x-ndjson"))
      return streamPrediction(request, input, user.id);
    const response = success(await calculate(input, user.id, request.signal));
    response.headers.set("Vary", "Accept");
    return response;
  } catch (error) {
    return failure(error);
  }
}
