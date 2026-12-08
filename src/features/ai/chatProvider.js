import { setTimeout as delay } from "node:timers/promises";
import { ApiError } from "../../lib/api/errors.js";
import { readEventStream } from "./eventStream.js";

const MAX_ANSWER_LENGTH = 10000;
const MAX_TOOL_CALLS = 12;
const MAX_PROVIDER_ATTEMPTS = 3;
const PROVIDER_IDLE_MS = 60_000;
class TransientProviderError extends Error {}

function isRetryableStatus(status) {
  return status === 408 || status === 429 || status >= 500;
}

async function requestChoice({ url, apiKey, send, body, signal, onDelta, onToolCalls, onRetry, onReset }) {
  let replaceDraft = false;
  for (let attempt = 1; attempt <= MAX_PROVIDER_ATTEMPTS; attempt++) {
    signal?.throwIfAborted();
    const idle = new AbortController();
    const attemptSignal = signal ? AbortSignal.any([signal, idle.signal]) : idle.signal;
    let timer;
    function resetIdleTimer() {
      clearTimeout(timer);
      timer = setTimeout(() => idle.abort(), PROVIDER_IDLE_MS);
    }
    try {
      resetIdleTimer();
      const response = await send(url, {
        method: "POST", signal: attemptSignal, redirect: "error",
        headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
        body,
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        if (isRetryableStatus(response.status)) throw new TransientProviderError();
        throw new ApiError(503, "AI_PROVIDER_REJECTED", "Penyedia AI menolak permintaan. Periksa konfigurasi model.");
      }
      const choice = await readChoice(response, text => {
        if (replaceDraft) {
          onReset();
          replaceDraft = false;
        }
        onDelta(text);
      }, onToolCalls, resetIdleTimer);
      if (!choice?.finish_reason ||
          (choice.finish_reason === "stop" && !choice.message?.content?.trim()))
        throw new TransientProviderError();
      return choice;
    } catch (error) {
      signal?.throwIfAborted();
      const retryable = idle.signal.aborted || error instanceof TransientProviderError ||
        error instanceof TypeError || error instanceof SyntaxError;
      if (!retryable) throw error;
      if (attempt === MAX_PROVIDER_ATTEMPTS) {
        throw new ApiError(503, "AI_PROVIDER_RETRIES_EXHAUSTED", "Penyedia AI belum merespons setelah 3 percobaan. Coba lagi.");
      }
    } finally {
      clearTimeout(timer);
    }
    replaceDraft = true;
    onRetry({ attempt: attempt + 1, maxAttempts: MAX_PROVIDER_ATTEMPTS });
    await delay(attempt * 500, undefined, { signal });
  }
}

async function readChoice(response, onDelta, onToolCalls, onProgress) {
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    return (await response.json()).choices?.[0];
  }
  if (!response.body) return;
  let content = "";
  let finishReason;
  const calls = new Map();
  for await (const { data } of readEventStream(response.body)) {
    if (data === "[DONE]") break;
    const frame = JSON.parse(data);
    if (frame.error) {
      const status = Number(frame.error.status ?? frame.error.status_code ?? frame.error.code);
      if ((Number.isInteger(status) && status >= 400 && !isRetryableStatus(status)) ||
          ["invalid_api_key", "authentication_error", "permission_denied", "model_not_found", "insufficient_quota"].includes(frame.error.code))
        throw new ApiError(503, "AI_PROVIDER_REJECTED", "Penyedia AI menolak permintaan. Periksa konfigurasi model.");
      throw new TransientProviderError();
    }
    const choice = frame.choices?.find(item => item.index === 0) ?? frame.choices?.[0];
    if (!choice) continue;
    const delta = choice.delta ?? {};
    if ((typeof delta.content === "string" && delta.content.trim()) || delta.tool_calls?.length || choice.finish_reason)
      onProgress();
    if (delta.tool_calls?.length && calls.size === 0) onToolCalls();
    for (const part of delta.tool_calls ?? []) {
      if (!Number.isInteger(part.index) || part.index < 0 || part.index >= MAX_TOOL_CALLS)
        throw new Error("Batas panggilan tool tercapai.");
      const call = calls.get(part.index) ?? { id: "", type: "function", function: { name: "", arguments: "" } };
      call.id += part.id ?? "";
      call.function.name += part.function?.name ?? "";
      call.function.arguments += part.function?.arguments ?? "";
      if (call.function.arguments.length > 64000) throw new Error("Argumen tool terlalu besar.");
      calls.set(part.index, call);
    }
    if (typeof delta.content === "string") {
      const next = delta.content.slice(0, MAX_ANSWER_LENGTH - content.length);
      content += next;
      if (next && calls.size === 0) onDelta(next);
    }
    if (choice.finish_reason) finishReason = choice.finish_reason;
  }
  const toolCalls = [...calls].sort(([a], [b]) => a - b).map(([, call]) => call);
  if (toolCalls.some(call => !call.id || !call.function.name)) return;
  if (toolCalls.length && finishReason !== "tool_calls") return;
  return { finish_reason: finishReason, message: { content, tool_calls: toolCalls } };
}

export function chatProvider({ baseUrl, apiKey, model, send = fetch }, history, {
  onDelta = () => {}, onToolCalls = () => {}, onRetry = () => {}, onReset = () => {},
} = {}) {
  let callCount = 0;
  return async ({ state, prompt, results, instructions, tools, signal, finalize = false }) => {
    const messages = state ? [...state] : [{ role: "system", content: instructions }, ...history];
    if (prompt !== undefined) messages.push({ role: "user", content: prompt });
    for (const result of results ?? []) {
      messages.push({ role: "tool", tool_call_id: result.callId, content: JSON.stringify(
        result.ok ? result.value : { error: "Tool gagal memproses permintaan." },
      ) });
    }
    if (finalize) {
      messages[0] = { ...messages[0], content: messages[0].content +
        "\nAkhiri giliran ini dengan jawaban langsung berdasarkan hasil yang sudah tersedia. Jika perbandingan model belum sempat dilakukan, berikan perbandingan kualitatif dan jelaskan keterbatasannya. Jika tindakan yang diminta belum sempat disiapkan, beri tahu pengguna." };
    }
    const choice = await requestChoice({
      url: baseUrl + "/chat/completions", apiKey, send, signal, onDelta, onToolCalls, onRetry, onReset,
      body: JSON.stringify({
        model, messages, stream: true,
        ...(!finalize && tools.length && { tools: tools.map(tool => ({
          type: "function", function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
        })) }),
      }),
    });
    const answer = choice?.message;
    if (!answer || !["stop", "tool_calls"].includes(choice.finish_reason)) return { status: "incomplete" };
    const nativeCalls = answer.tool_calls ?? [];
    callCount += nativeCalls.length;
    if (callCount > MAX_TOOL_CALLS) throw new Error("Batas panggilan tool tercapai.");
    messages.push({ role: "assistant", content: answer.content || null, ...(nativeCalls.length && { tool_calls: nativeCalls }) });
    return {
      status: "completed", state: messages,
      messages: answer.content ? [{ text: answer.content, phase: nativeCalls.length ? "commentary" : "final_answer" }] : [],
      calls: nativeCalls.map(call => {
        let args;
        try { args = JSON.parse(call.function.arguments); } catch { args = null; }
        return { id: call.id, name: call.function.name, args };
      }),
    };
  };
}
