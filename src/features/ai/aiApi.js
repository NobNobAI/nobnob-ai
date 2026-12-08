import { readEventStream } from "./eventStream.js";

export async function aiRequest(
  path = "",
  { method = "GET", body, signal } = {},
) {
  let response;
  try {
    response = await fetch(`/api/ai/conversations${path}`, {
      method,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Tidak dapat terhubung. Periksa koneksi lalu coba lagi.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || !("data" in result)) {
    const error = new Error(
      result?.error?.message || "Permintaan gagal. Silakan coba lagi.",
    );
    error.status = response.status;
    error.code = result?.error?.code;
    error.fields = result?.error?.fields;
    throw error;
  }
  return result;
}

function aiRunError(problem, requestId) {
  const error = new Error(problem?.message || "AI belum dapat menjawab. Coba lagi.");
  error.code = problem?.code ?? "AI_RUN_FAILED";
  error.requestId = requestId;
  return error;
}

export async function runAiMessage(conversationId, messageId, { onStatus, onDelta, onReset, onCommentary, attemptId, signal }) {
  let response;
  try {
    response = await fetch(`/api/ai/conversations/${conversationId}/run`, {
      method: "POST", cache: "no-store", signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message_id: messageId, attempt_id: attemptId }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw aiRunError({ code: "AI_NETWORK_ERROR", message: "Tidak dapat terhubung. Periksa koneksi lalu coba lagi." });
  }
  const requestId = response.headers.get("X-Request-Id");
  if (!response.ok || !response.body) {
    const result = await response.json().catch(() => null);
    throw aiRunError(result?.error, result?.requestId ?? requestId);
  }
  try {
    for await (const { event, data } of readEventStream(response.body)) {
      const payload = JSON.parse(data);
      if (event === "status") onStatus?.(payload.tool, payload);
      if (event === "delta" && typeof payload.text === "string") onDelta?.(payload.text);
      if (event === "reset") onReset?.();
      if (event === "commentary" && typeof payload.text === "string") onCommentary?.(payload.text);
      if (event === "done") return payload;
      if (event === "error") throw aiRunError(payload, payload.requestId ?? requestId);
    }
  } catch (error) {
    if (signal?.aborted || error.code) throw error;
    if (error instanceof SyntaxError)
      throw aiRunError({ code: "AI_INVALID_STREAM", message: "Pembaruan jawaban tidak dapat dibaca. Coba lagi." }, requestId);
  }
  throw aiRunError({
    code: "AI_STREAM_INTERRUPTED",
    message: "Koneksi terputus sebelum jawaban diterima. Coba lagi.",
  }, requestId);
}
