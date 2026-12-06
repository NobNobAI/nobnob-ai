"use client";

import { useEffect, useRef, useState } from "react";
import { fromWibInput, parseDuration, predictionHashtagCount } from "./postSchema";

function predictionInput(caption, hashtags, duration, schedule) {
  let seconds;
  try { seconds = parseDuration(duration); }
  catch { throw new Error("Isi durasi yang valid."); }
  if (!seconds || seconds < 10 || seconds > 180)
    throw new Error("Isi durasi antara 10 detik dan 3 menit.");
  let uploadAt;
  try { uploadAt = fromWibInput(schedule); } catch {}
  if (!uploadAt || Date.parse(uploadAt) <= Date.now())
    throw new Error("Isi tanggal dan jam rencana upload yang masih akan datang.");
  const count = predictionHashtagCount(hashtags, caption);
  if (count > 15) throw new Error("Gunakan maksimal 15 hashtag.");
  if ((caption ?? "").length > 4000) throw new Error("Caption maksimal 4.000 karakter.");
  return { duration_seconds: seconds, scheduled_wib: schedule, hashtag_count: count, caption: caption ?? "" };
}

export default function PostPrediction({ inputs, disabled, onResult }) {
  const [title, caption, hashtags, duration, schedule] = inputs;
  const inputKey = JSON.stringify([caption, hashtags, duration, schedule]);
  const request = useRef(null);
  const [run, setRun] = useState(null);
  const current = run?.inputKey === inputKey ? run : null;
  const busy = current?.status === "running";
  const result = current?.result;
  const needsUpdate = !current && Boolean(run?.result);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, [inputKey]);

  async function calculate() {
    onResult(null);
    let body;
    try {
      body = predictionInput(caption, hashtags, duration, schedule);
    } catch (error) {
      setRun({ inputKey, error: error.message });
      return;
    }

    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const pending = { inputKey, status: "running" };
    setRun(pending);
    try {
      const response = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.data) {
        throw new Error(payload?.error?.message || "Prediksi belum dapat diambil. Coba lagi.");
      }
      if (!controller.signal.aborted) {
        setRun({ inputKey, result: payload.data });
        onResult({ inputKey, receipt: payload.data.receipt });
      }
    } catch (error) {
      if (controller.signal.aborted) {
        setRun(previous => previous === pending ? null : previous);
      } else setRun({
        inputKey,
        error: error instanceof TypeError ? "Koneksi terputus. Coba hitung lagi." : error.message,
      });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return (
    <section aria-label="Prediksi performa" className="rounded-card border border-border bg-surface p-4 sm:p-5">
      <h2 className="text-sm font-semibold">Prediksi performa</h2>
      <div aria-live="polite" className="mt-4">
        {result ? (
          <div className="prediction-result grid justify-items-center gap-1 rounded-control border border-border/60 bg-background/60 px-4 py-5 text-center">
            <p className="font-primary text-xl font-bold text-primary">{result.label}</p>
            {result.comparison_video_count && <p className="text-xs text-muted">Dibandingkan dengan {result.comparison_video_count} video terakhir akun yang memenuhi syarat.</p>}
          </div>
        ) : busy ? (
          <div role="status" className="relative grid min-h-32 place-items-center overflow-hidden rounded-control border border-border/60 bg-background/60">
            <div className="prediction-sheet is-scanning relative w-40 overflow-hidden rounded-xl border border-border bg-surface p-3 text-center shadow-xs">
              <p className="truncate text-xs font-semibold">{title?.trim() || "Kontenmu"}</p>
              <p className="mt-2 text-[11px] text-muted">{duration}</p>
              <p className="mt-2 text-[11px] font-medium text-primary">Menyiapkan pembanding dan menghitung prediksi…</p>
            </div>
            <div aria-hidden="true" className="prediction-scan-beam pointer-events-none absolute inset-x-5 top-3 h-px" />
          </div>
        ) : current?.error ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-xs text-danger">{current.error}</p>
        ) : needsUpdate ? (
          <p className="rounded-control bg-warning-soft px-3 py-2 text-xs text-warning">Input berubah. Hitung ulang untuk melihat hasil terbaru.</p>
        ) : null}
      </div>
      <button type="button" onClick={calculate} disabled={busy || disabled}
        className="mt-3 min-h-10 w-full cursor-pointer rounded-control bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-default disabled:opacity-60"
      >
        {result || needsUpdate ? "Hitung Ulang" : "Hitung Prediksi"}
      </button>
    </section>
  );
}
