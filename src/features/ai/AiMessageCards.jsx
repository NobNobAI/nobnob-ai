import { formatTimestampInWib } from "../../utils/time/wib.js";

const proposalLabels = {
  create_post: { title: "Review Post baru", approve: "Setujui dan simpan" },
  update_post: { title: "Review perubahan Post", approve: "Simpan perubahan" },
  delete_post: { title: "Review penghapusan Post", approve: "Hapus Post" },
};

const fieldLabels = {
  title: "Judul",
  status: "Status",
  scheduled_at: "Jadwal",
  duration_seconds: "Durasi",
  content: "Konsep",
  caption: "Caption",
  hashtags: "Hashtag",
  video_url: "Tautan TikTok",
};

const postStatuses = {
  draft: "Draft",
  scheduled: "Terjadwal",
  uploaded: "Sudah Upload",
};

function Schedule({ value }) {
  const date = formatTimestampInWib(value);
  return date
    ? <time dateTime={date.isoWib}>{date.labelDateId} · {date.timeWib.replace(":", ".")} WIB</time>
    : value;
}

function FieldValue({ name, value }) {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return "Dikosongkan";
  if (name === "scheduled_at") return <Schedule value={value} />;
  if (name === "duration_seconds") return value + " detik";
  if (name === "status") return postStatuses[value] ?? value;
  return Array.isArray(value) ? value.join(" ") : value;
}

export function PredictionCard({ result }) {
  const { error, label, scheduled_at, duration_seconds, hashtag_count, comparison_video_count } = result;
  const labelColor = error ? "text-muted" : label === "Berpotensi Naik" ? "text-success" :
    label === "Berpotensi Turun" ? "text-danger" : "text-foreground";

  return (
    <details className="group min-w-0 border-y border-border">
      <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[minmax(0,1fr)_1.25rem] items-center gap-3 rounded-sm px-1 py-2 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="text-muted">Prediksi performa</span>
          <strong className={labelColor}>{error ? "Belum tersedia" : label}</strong>
        </span>
        <svg
          aria-hidden="true"
          className="size-5 shrink-0 text-muted group-open:rotate-180"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="px-1 pb-3 text-xs leading-5 text-muted">
        {error ? <p>{error}</p> : (
          <>
            <p>{duration_seconds} detik · {hashtag_count} hashtag · <Schedule value={scheduled_at} /></p>
            <p>Dibandingkan dengan {comparison_video_count} video terakhir akun yang memenuhi syarat.</p>
          </>
        )}
      </div>
    </details>
  );
}

export function PostReviewCard({ proposal, busy, onDecision }) {
  if (!Object.hasOwn(proposalLabels, proposal.kind)) return null;
  const labels = proposalLabels[proposal.kind];
  const creating = proposal.kind === "create_post";
  const { title, status, scheduled_at, duration_seconds, ...details } = proposal.fields ?? {};
  const fields = creating ? details : proposal.fields ?? {};
  const visibleFields = Object.keys(fieldLabels).filter(name => Object.hasOwn(fields, name));
  const metadata = [
    scheduled_at && <Schedule key="schedule" value={scheduled_at} />,
    postStatuses[status],
    duration_seconds && duration_seconds + " detik",
  ].filter(Boolean);

  return (
    <section aria-label={labels.title} className="min-w-0 overflow-hidden rounded-card border border-border bg-surface">
      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <p className="text-[13px] font-semibold">{labels.title}</p>
          <p className="text-xs text-muted">Menunggu persetujuan</p>
        </div>
        <h2 className="mt-1 text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
          {(creating && title) || proposal.title}
        </h2>
        {creating && metadata.length > 0 && (
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] leading-5 text-muted">
            {metadata.map((item, index) => <span key={index}>{item}</span>)}
          </p>
        )}
        {proposal.kind === "delete_post" && <p className="mt-2 text-[13px] text-muted">Post ini akan dihapus setelah kamu menyetujui usulannya.</p>}
      </div>
      {visibleFields.length > 0 && (
        <dl className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-border px-4 py-3 text-sm leading-5 sm:grid-cols-[5rem_minmax(0,1fr)] sm:px-5">
          {visibleFields.map(name => (
            <div key={name} className="contents">
              <dt className="text-[13px] text-muted">{fieldLabels[name]}</dt>
              <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere"><FieldValue name={name} value={fields[name]} /></dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-sidebar/30 px-3 py-2 sm:px-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => onDecision(proposal.messageId, "cancel")}
          className="min-h-11 cursor-pointer rounded-control px-3 text-[13px] font-semibold hover:bg-surface disabled:cursor-default disabled:opacity-50"
        >
          Batalkan
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onDecision(proposal.messageId, "approve")}
          className={`min-h-11 cursor-pointer rounded-control px-3 text-[13px] font-semibold disabled:cursor-default disabled:opacity-50 ${
            proposal.kind === "delete_post" ? "bg-danger-soft text-danger" : "bg-primary text-primary-foreground hover:bg-primary-hover"
          }`}
        >
          {labels.approve}
        </button>
      </div>
    </section>
  );
}
