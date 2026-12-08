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

export async function POST(request) {
  try {
    verifyOrigin(request);
    const { user } = await requireUser();
    const input = inputSchema.parse(await readJson(request));
    const result = await predict(input, () => accountsService(user.id), request.signal);
    if (result.error) throw new ApiError(result.status ?? 422, result.code ?? "PREDICTION_UNAVAILABLE", result.error);
    return success({
      label: result.label,
      comparison_video_count: result.comparison_video_count,
      receipt: issuePredictionReceipt(user.id, result),
    });
  } catch (error) {
    return failure(error);
  }
}
