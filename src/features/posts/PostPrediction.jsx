"use client";

import { useEffect, useRef, useState } from "react";
import { fromWibInput, getPredictionText, parseDuration } from "./postSchema";

function predictionInput(caption, hashtags, duration, schedule) {
  const emptyDuration = !duration || duration === "00:00:00";
  if (emptyDuration && !schedule)
    throw new Error("Isi durasi video (10 detik–3 menit) serta tanggal dan jam rencana unggah (WIB).");
  if (emptyDuration) throw new Error("Isi durasi video antara 10 detik dan 3 menit.");

  let seconds;
  try { seconds = parseDuration(duration); }
  catch { throw new Error("Isi durasi video yang valid dalam jam, menit, dan detik."); }
  if (seconds < 10 || seconds > 180)
    throw new Error("Pilih durasi video antara 10 detik dan 3 menit.");

  if (!schedule) throw new Error("Isi tanggal dan jam rencana unggah (WIB).");
  let uploadAt;
  try { uploadAt = fromWibInput(schedule); }
  catch { throw new Error("Isi tanggal dan jam rencana unggah yang valid (WIB)."); }
  if (Date.parse(uploadAt) <= Date.now())
    throw new Error("Pilih tanggal dan jam rencana unggah yang masih akan datang (WIB).");
  const text = getPredictionText(caption ?? "", hashtags);
  if (text.hashtag_count > 15) throw new Error("Gunakan maksimal 15 hashtag.");
  if (text.caption.length > 4000) throw new Error("Gabungan caption dan hashtag maksimal 4.000 karakter.");
  return { duration_seconds: seconds, scheduled_wib: schedule, ...text };
}

const inputIcons = {
  caption: "M4 5h16v11H9l-5 4V5ZM8 9h8m-8 3h5",
  hashtags: "m9 3-3 18M18 3l-3 18M3 9h18M2 15h18",
  duration: "M12 8v4l3 2M9 2h6M12 2v3M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  schedule: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-10 5h4",
};

function Icon({ path }) {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

async function readPrediction(response, onProgress) {
  if (!response.headers.get("content-type")?.startsWith("application/x-ndjson") || !response.body)
    return response.json().catch(() => null);

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let terminal = null;
  function readLine(line) {
    if (!line.trim()) return;
    let event;
    try { event = JSON.parse(line); }
    catch { throw new Error("Respons prediksi terputus. Coba hitung lagi."); }
    if (event.progress) onProgress(event.progress);
    else terminal = event;
  }

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (buffer + value).split("\n");
      buffer = lines.pop();
      lines.forEach(readLine);
    }
    readLine(buffer);
    return terminal;
  } finally {
    reader.releaseLock();
  }
}

const progressText = {
  loading_history: "Memuat histori video TikTok…",
  scoring_history: "Menyiapkan skor pembanding…",
  baseline_ready: "Skor pembanding sudah tersedia.",
  scoring_draft: "Menghitung prediksi untuk Draft…",
};

const historyNotices = {
  PREDICTION_HISTORY_EMPTY: "Belum ada video pembanding",
  PREDICTION_HISTORY_INSUFFICIENT: "Video pembanding belum cukup",
  PREDICTION_HISTORY_INCOMPLETE: "Histori TikTok belum lengkap",
};

function PredictionPreview({ title, duration, busy }) {
  return (
    <div className="relative grid min-h-40 place-items-center overflow-hidden rounded-control border border-border/70 bg-background/70 py-5">
      <div aria-hidden="true" className="absolute h-26 w-36 translate-x-2 -rotate-6 rounded-xl border border-sidebar-border bg-sidebar/50" />
      <div className={`prediction-sheet relative w-36 rounded-xl border border-border bg-surface p-3 shadow-xs ${busy ? "is-scanning" : ""}`}>
        <div className="mb-2 flex items-center gap-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-sidebar text-primary">
            <Icon path="M4 5h16v14H4zM10 9l5 3-5 3V9Z" />
          </span>
          <span className="truncate text-[10px] font-semibold">{title?.trim() || "Kontenmu"}</span>
        </div>
        <div aria-hidden="true" className="space-y-1.5">
          <div className="h-1.5 rounded-full bg-border/70" />
          <div className="h-1.5 w-4/5 rounded-full bg-border/60" />
          <div className="h-1.5 w-3/5 rounded-full bg-sidebar-active" />
        </div>
        <div className="mt-3 flex justify-between text-[10px] text-muted">
          <span>{duration || "00:00:00"}</span>
          <span aria-hidden="true" className="text-primary">#</span>
        </div>
      </div>
      {busy && <div aria-hidden="true" className="prediction-scan-beam pointer-events-none absolute inset-x-5 top-3 h-px" />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-3 text-primary/30">
        <span className="absolute top-0 left-0 size-3 border-t border-l" />
        <span className="absolute top-0 right-0 size-3 border-t border-r" />
        <span className="absolute bottom-0 left-0 size-3 border-b border-l" />
        <span className="absolute right-0 bottom-0 size-3 border-r border-b" />
      </div>
    </div>
  );
}

export default function PostPrediction({ inputs, disabled }) {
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
    let body;
    try {
      body = predictionInput(caption, hashtags, duration, schedule);
    } catch (error) {
      setRun({ inputKey, error: error.message, validation: true });
      return;
    }

    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const pending = { inputKey, status: "running", controller };
    setRun(pending);
    try {
      const response = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const payload = await readPrediction(response, progress => {
        if (!controller.signal.aborted)
          setRun(previous => previous?.controller === controller ? { ...previous, progress } : previous);
      });
      if (!response.ok || !payload?.data) {
        if (!controller.signal.aborted)
          setRun({
            inputKey,
            code: payload?.error?.code,
            error: payload?.error?.message || "Respons prediksi belum lengkap. Coba hitung lagi.",
          });
        return;
      }
      if (!controller.signal.aborted) setRun({ inputKey, result: payload.data });
    } catch (error) {
      if (controller.signal.aborted) {
        setRun(previous => previous?.controller === controller ? null : previous);
      } else setRun({
        inputKey,
        error: error instanceof TypeError ? "Koneksi terputus. Coba hitung lagi." : error.message,
      });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  const progress = current?.progress;
  const notice = historyNotices[current?.code];
  const scoringHistory = progress?.stage === "scoring_history";
  const { hashtag_count: hashtagCount } = getPredictionText(caption ?? "", hashtags);
  const [scheduledDate, scheduledTime] = schedule?.split("T") ?? [];
  const fields = [
    { key: "caption", label: "Caption", value: caption?.trim() ? "Diisi" : "Belum diisi" },
    { key: "hashtags", label: "Hashtag", value: `${hashtagCount} / 15` },
    { key: "duration", label: "Durasi", value: duration && duration !== "00:00:00" ? duration : "Belum diisi" },
    { key: "schedule", label: "Jadwal", value: scheduledTime ? `${scheduledTime} WIB` : "Belum diisi" },
  ];

  return (
    <section aria-label="Prediksi performa" className="overflow-hidden rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Prediksi performa</h2>
        <span className="rounded-full bg-sidebar px-2 py-1 text-[11px] font-medium text-primary">Simulasi</span>
      </div>
      {result ? (
        <div role="status" className="prediction-result grid min-h-40 place-content-center gap-2 rounded-control border border-border/70 bg-background/70 px-5 text-center">
          <p className="font-primary text-xl font-bold text-primary">{result.label}</p>
          {result.comparison_video_count > 0 && (
            <p className="text-xs text-muted">Dibandingkan dengan {result.comparison_video_count} video terakhir akun yang memenuhi syarat.</p>
          )}
        </div>
      ) : (
        <PredictionPreview title={title} duration={duration} busy={busy} />
      )}
      <dl className="mt-3 grid grid-cols-4 gap-1.5 text-center text-muted">
        {fields.map(({ key, label, value }) => (
          <div key={key} className="min-w-0 rounded-control py-2">
            <dt className="grid justify-items-center gap-1.5 text-[10px]">
              <Icon path={inputIcons[key]} />
              {label}
            </dt>
            <dd className="mt-0.5 text-[10px] font-medium text-foreground">
              {key === "schedule" && scheduledDate && <span className="block">{scheduledDate.split("-").reverse().join("/")}</span>}
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">Caption boleh kosong. Hashtag dari caption dan kolom Hashtag dihitung bersama.</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">Hasil simulasi hanya tampil di formulir ini.</p>
      <div className="mt-2 min-h-4">
        {busy ? (
          <div className="rounded-control bg-sidebar/60 p-3 text-xs text-primary">
            <p role="status" className="font-medium">
              {progressText[progress?.stage] ?? "Menyiapkan pembanding dan menghitung prediksi…"}
              {scoringHistory && ` ${progress.completed} dari ${progress.total} video selesai.`}
            </p>
            {scoringHistory && (
              <progress className="mt-2 block h-1.5 w-full accent-primary" aria-label="Progres penilaian video pembanding"
                value={progress.completed} max={progress.total} />
            )}
          </div>
        ) : notice ? (
          <div role="status" className="flex items-start gap-2 rounded-control border border-border bg-background px-3 py-2.5 text-xs">
            <span className="mt-0.5 text-muted"><Icon path="M12 11v5m0-8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></span>
            <div>
              <p className="font-semibold">{notice}</p>
              <p className="mt-1 leading-relaxed text-muted">{current.error}</p>
            </div>
          </div>
        ) : current?.validation ? (
          <p role="alert" className="rounded-control border border-border bg-background px-3 py-2.5 text-xs text-muted">{current.error}</p>
        ) : current?.error ? (
          <p role="alert" className="rounded-control bg-coral-soft px-3 py-2 text-xs text-danger">{current.error}</p>
        ) : needsUpdate ? (
          <p role="status" className="rounded-control bg-warning-soft px-3 py-2 text-xs text-warning">Input berubah. Hitung ulang untuk melihat hasil terbaru.</p>
        ) : null}
      </div>
      <button type="button" onClick={calculate} disabled={busy || disabled}
        className="mt-3 flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-control bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-default disabled:opacity-60"
      >
        <Icon path="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
        {busy ? "Menghitung…" : result || needsUpdate ? "Hitung Ulang" : "Hitung Prediksi"}
      </button>
    </section>
  );
}
