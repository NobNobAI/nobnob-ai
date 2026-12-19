"use client";
import Image from "next/image";
import { AccountCardSkeleton } from "@/components/PageSkeletons";
import { SkeletonGroup, SkeletonRows, Skeleton } from "@/components/Skeleton";
import Link from "next/link";
import ImportVideoDialog from "./ImportVideoDialog";
import { accountVideoRows, useAccountVideos } from "./useAccountVideos";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorkspace } from "@/components/WorkspaceQueryProvider";
import { Button } from "@/components/Controls";
import {
  Card,
  PostHeader,
  PostDialog,
  QueryError,
  WibDate,
} from "@/features/posts/PostsUi";
import { accountsRequest } from "./accountsApi";
const number = (value) =>
  typeof value === "number"
    ? new Intl.NumberFormat("id-ID").format(value)
    : "—";
const labels = {
  connected: "Terhubung",
  disconnected: "Terputus",
  reconnect_required: "Perlu dihubungkan ulang",
  not_connected: "Belum terhubung",
};
const messages = {
  connected: "Akun TikTok berhasil dihubungkan.",
  same_account:
    "Akun TikTok yang sama masih terhubung. Untuk menggantinya, masuk dengan akun TikTok lain di browser ini, lalu pilih Ganti akun TikTok lagi.",
  cancelled: "Koneksi dibatalkan. Anda dapat menghubungkan akun lagi.",
  failed: "Akun belum berhasil dihubungkan. Silakan coba lagi.",
  unavailable: "Koneksi TikTok belum tersedia. Silakan coba lagi nanti.",
  login_required: "Masuk kembali ke NobNob sebelum menghubungkan TikTok.",
  expired:
    "Sesi koneksi TikTok berakhir atau sudah pernah digunakan. Pilih Hubungkan TikTok untuk memulai lagi.",
  permission_required:
    "Izin profil dan daftar video TikTok diperlukan. Hubungkan ulang akun dan izinkan keduanya.",
  account_conflict:
    "Koneksi berubah atau akun TikTok ini sudah tertaut. Coba lagi dengan akun TikTok yang sama seperti sebelumnya.",
  storage_unavailable:
    "Koneksi TikTok belum dapat disimpan. Silakan coba lagi nanti.",
  provider_failed:
    "TikTok belum dapat menyelesaikan koneksi. Pilih Hubungkan TikTok untuk mencoba lagi.",
};
export default function AccountsWorkspace({ connectionResult }) {
  const { queryKeys } = useWorkspace();
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState("");
  const [before, setBefore] = useState("");
  const [importVideo, setImportVideo] = useState(null);
  const connectionKey = [...queryKeys.accounts, "connection"];
  const connection = useQuery({
    queryKey: connectionKey,
    queryFn: ({ signal }) => accountsRequest("", { signal }),
    refetchOnMount: "always",
  });
  const account = connection.data?.data;
  const connected = account?.status === "connected" && account.has_token;
  const videos = useAccountVideos({ account, enabled: !!connected });
  const {
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = videos;
  const unreadableToken = videos.error?.code === "TIKTOK_TOKEN_UNAVAILABLE";
  useEffect(() => {
    if (
      connected &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isFetchNextPageError
    )
      void fetchNextPage();
  }, [
    connected,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  ]);
  const history = useQuery({
    queryKey: [
      ...queryKeys.accounts,
      "history",
      account?.id,
      account?.last_sync_at,
      before,
    ],
    enabled: !!connected && !!before,
    retry: false,
    queryFn: ({ signal }) =>
      accountsRequest("/history?before=" + encodeURIComponent(before), {
        signal,
      }),
  });
  const disconnect = useMutation({
    mutationFn: () => accountsRequest("/disconnect", { method: "POST" }),
    onSuccess: async (result) => {
      setConfirming(false);
      setBefore("");
      setNotice(result.data.warning || "Koneksi TikTok sudah diputus.");
      await client.cancelQueries({ queryKey: queryKeys.accounts });
      client.removeQueries({ queryKey: [...queryKeys.accounts, "videos"] });
      client.removeQueries({ queryKey: [...queryKeys.accounts, "history"] });
      client.setQueryData(connectionKey, { data: result.data, meta: {} });
      await Promise.all(
        [queryKeys.analytics, queryKeys.dashboard].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
  const recovery = useQuery({
    queryKey: [...queryKeys.accounts, "recovery"],
    queryFn: ({ signal }) => accountsRequest("/recovery", { signal }),
    enabled: connectionResult === "recovery_pending",
    refetchOnMount: "always",
    retry: false,
  });
  const pendingRecovery = recovery.data?.data;
  const resolveRecovery = useMutation({
    mutationFn: (confirm) =>
      accountsRequest("/recovery", {
        method: "POST",
        body: { id: pendingRecovery.id, confirm },
      }),
    onSuccess: async (result) => {
      const recovered = result.data.status === "connected";
      setNotice(
        recovered
          ? "Koneksi TikTok berhasil dipulihkan."
          : "Pemulihan koneksi dibatalkan.",
      );
      window.history.replaceState(null, "", "/dashboard/accounts");
      client.setQueryData([...queryKeys.accounts, "recovery"], {
        data: null,
        meta: {},
      });
      if (!recovered) return;
      setBefore("");
      await client.cancelQueries({ queryKey: queryKeys.accounts });
      client.removeQueries({ queryKey: [...queryKeys.accounts, "videos"] });
      client.removeQueries({ queryKey: [...queryKeys.accounts, "history"] });
      await Promise.all(
        [
          queryKeys.accounts,
          queryKeys.analytics,
          queryKeys.dashboard,
          queryKeys.posts,
          queryKeys.calendar,
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });
  const rows = accountVideoRows(videos.data);
  const report = history.data?.data;
  const stopped =
    videos.data?.pages.at(-1)?.meta.has_more && !videos.hasNextPage;
  const callbackMessage = Object.hasOwn(messages, connectionResult)
    ? messages[connectionResult]
    : "";
  const callbackFailed =
    callbackMessage && !["connected", "cancelled"].includes(connectionResult);
  return (
    <>
      <PostHeader
        eyebrow="Akun media sosial"
        title="Accounts"
        description="Hubungkan TikTok dan tinjau video usaha Anda."
      >
        <Button
          variant="secondary"
          disabled={
            connection.isFetching || videos.isFetching || disconnect.isPending
          }
          onClick={() => {
            setNotice("");
            void client.invalidateQueries({ queryKey: queryKeys.accounts });
          }}
        >
          Muat Ulang
        </Button>
      </PostHeader>
      {(notice || callbackMessage) && (
        <p
          role={!notice && callbackFailed ? "alert" : "status"}
          className={
            "mb-5 rounded-control px-4 py-3 text-sm " +
            (!notice && callbackFailed
              ? "bg-coral-soft text-danger"
              : "bg-sidebar")
          }
        >
          {notice || callbackMessage}
        </p>
      )}
      {connectionResult === "recovery_pending" &&
        !resolveRecovery.isSuccess &&
        !pendingRecovery &&
        (recovery.isError ? (
          <QueryError error={recovery.error} retry={() => recovery.refetch()} />
        ) : recovery.isPending ? (
          <SkeletonGroup label="Memuat pemulihan TikTok">
            <AccountCardSkeleton />
          </SkeletonGroup>
        ) : (
          <p role="alert" className="mb-5 text-sm text-danger">
            Permintaan pemulihan sudah berakhir. Hubungkan TikTok kembali.
          </p>
        ))}
      {connection.isPending ? (
        <SkeletonGroup label="Memuat koneksi TikTok">
          <AccountCardSkeleton />
        </SkeletonGroup>
      ) : connection.isError ? (
        <QueryError
          error={connection.error}
          retry={() => connection.refetch()}
        />
      ) : (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                {account.avatar_url ? (
                  <Image
                    src={account.avatar_url}
                    alt=""
                    width={56}
                    height={56}
                    unoptimized
                    referrerPolicy="no-referrer"
                    className="size-14 rounded-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sidebar font-primary text-lg font-bold text-primary"
                  >
                    Tk
                  </span>
                )}
                <div className="min-w-0">
                  <h2 className="wrap-anywhere text-lg font-semibold">
                    {account.display_name || "Akun TikTok"}
                  </h2>
                  <p
                    className={
                      "mt-1 text-xs " +
                      (connected && !unreadableToken
                        ? "text-success"
                        : "text-muted")
                    }
                  >
                    {unreadableToken
                      ? labels.reconnect_required
                      : labels[account.status] || labels.not_connected}
                  </p>
                  {account.last_sync_at && (
                    <p className="mt-2 text-xs text-muted">
                      Diperbarui <WibDate value={account.last_sync_at} />
                    </p>
                  )}
                </div>
              </div>
              {connected ? (
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="/api/accounts/tiktok/connect?mode=switch"
                    className="px-2 py-2 text-sm font-semibold text-primary hover:underline"
                  >
                    Ganti akun TikTok
                  </a>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      disconnect.reset();
                      setConfirming(true);
                    }}
                  >
                    Putuskan Koneksi
                  </Button>
                </div>
              ) : (
                <a
                  href="/api/accounts/tiktok/connect"
                  className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  {account.status === "not_connected"
                    ? "Hubungkan TikTok"
                    : "Hubungkan Ulang"}
                </a>
              )}
            </div>
            {!connected && (
              <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted">
                Hubungkan akun TikTok usaha Anda untuk melihat video publik dan
                statistiknya. Anda akan memilih izin melalui TikTok.
              </p>
            )}
            {!connected && account.has_token && (
              <button
                type="button"
                className="mt-4 cursor-pointer text-sm font-medium text-primary"
                onClick={() => setConfirming(true)}
              >
                Putuskan Koneksi
              </button>
            )}
          </Card>
          {connected && (
            <>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">Video TikTok</h2>
                    <p className="mt-1 text-xs text-muted">
                      {rows.length} video dimuat
                      {videos.isFetchingNextPage
                        ? " · Mengambil video berikutnya…"
                        : videos.hasNextPage || stopped || videos.isError
                          ? " · Pengambilan belum selesai"
                          : videos.data
                            ? " · Pengambilan daftar selesai"
                            : ""}
                    </p>
                  </div>
                  <span className="text-xs text-muted">
                    Video publik pada akun terhubung
                  </span>
                </div>
                {stopped && (
                  <p role="alert" className="mt-4 text-sm text-warning">
                    Pengambilan berhenti karena halaman berikutnya belum dapat
                    dipastikan. Pilih Muat Ulang untuk mencoba lagi.
                  </p>
                )}
                {videos.isError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-control bg-coral-soft p-3 text-sm text-danger"
                  >
                    <p>
                      {unreadableToken
                        ? "Izin TikTok yang tersimpan tidak dapat dibaca. Hubungkan ulang akun TikTok Anda."
                        : videos.error.message}
                    </p>
                    {(unreadableToken || videos.error.status === 409) && (
                      <a
                        href="/api/accounts/tiktok/connect"
                        className="my-3 block font-semibold text-primary"
                      >
                        Hubungkan Ulang
                      </a>
                    )}
                    {!unreadableToken && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          videos.data
                            ? videos.fetchNextPage()
                            : videos.refetch()
                        }
                      >
                        Lanjutkan Pengambilan
                      </Button>
                    )}
                  </div>
                )}
                {videos.isPending ? (
                  <SkeletonGroup label="Memuat video">
                    <SkeletonRows count={3} kind="video" />
                  </SkeletonGroup>
                ) : !rows.length && !videos.isError ? (
                  <p className="py-10 text-center text-sm text-muted">
                    Belum ada video publik yang dapat ditampilkan.
                  </p>
                ) : (
                  <ul className="mt-5 divide-y divide-border">
                    {rows.map((video) => (
                      <li key={video.id} className="flex min-w-0 gap-4 py-5">
                        {video.cover_url ? (
                          <Image
                            src={video.cover_url}
                            alt=""
                            width={80}
                            height={108}
                            unoptimized
                            referrerPolicy="no-referrer"
                            className="h-27 w-20 shrink-0 rounded-control object-cover"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="h-27 w-20 shrink-0 rounded-control bg-background"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="wrap-anywhere text-sm font-semibold">
                            {video.title || video.description || "Tanpa judul"}
                          </h3>
                          {video.description &&
                            video.description !== video.title && (
                              <p className="mt-1 line-clamp-2 wrap-anywhere text-xs text-muted">
                                {video.description}
                              </p>
                            )}
                          <p className="mt-2 text-xs text-muted">
                            {video.published_at ? (
                              <WibDate value={video.published_at} />
                            ) : (
                              "Tanggal publikasi belum tersedia"
                            )}
                          </p>
                          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                            {[
                              ["views", "Views"],
                              ["likes", "Likes"],
                              ["comments", "Komentar"],
                              ["shares", "Shares"],
                            ].map(([key, label]) => (
                              <div key={key}>
                                <dt className="text-[10px] text-muted">
                                  {label}
                                </dt>
                                <dd className="wrap-anywhere text-xs font-semibold tabular-nums">
                                  {number(video.metrics[key])}
                                </dd>
                              </div>
                            ))}
                          </dl>
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            {video.linked_post_id ? (
                              <>
                                <span className="rounded-full bg-success-soft px-2 py-1 text-xs text-success">
                                  Tertaut
                                </span>
                                <Link
                                  href={`/dashboard/posts/${video.linked_post_id}`}
                                  className="text-xs font-semibold text-primary"
                                >
                                  Buka Post
                                </Link>
                              </>
                            ) : (
                              video.selection_token && (
                                <Button
                                  variant="secondary"
                                  onClick={() => setImportVideo(video)}
                                >
                                  Buat Post dari video
                                </Button>
                              )
                            )}
                            {video.share_url && (
                              <a
                                href={video.share_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs font-semibold text-primary"
                              >
                                Buka di TikTok ↗
                              </a>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {videos.isFetchingNextPage && (
                  <p role="status" className="mt-4 text-xs text-muted">
                    Mengambil halaman berikutnya…
                  </p>
                )}
              </Card>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">Histori performa akun</h2>
                    <p className="mt-1 text-xs text-muted">
                      Ringkasan statistik video sebelumnya untuk evaluasi
                      konten.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={history.isFetching}
                    onClick={() => setBefore(new Date().toISOString())}
                  >
                    {history.isFetching
                      ? "Mengambil histori…"
                      : report
                        ? "Perbarui Histori"
                        : "Periksa Histori"}
                  </Button>
                </div>
                {history.isFetching && !report && (
                  <SkeletonGroup label="Memuat histori TikTok" className="mt-5">
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      {[0, 1, 2, 3].map((index) => (
                        <Skeleton key={index} className="h-12 w-full" />
                      ))}
                    </div>
                  </SkeletonGroup>
                )}
                {history.isError && (
                  <p role="alert" className="mt-4 text-sm text-danger">
                    {history.error.message}
                  </p>
                )}
                {report && (
                  <div className="mt-5 space-y-4">
                    <p role="status" className="text-sm">
                      {report.coverage.status === "complete"
                        ? "Pengambilan histori selesai"
                        : report.coverage.status === "partial"
                          ? "Sebagian histori berhasil diambil"
                          : "Histori belum dapat diambil"}{" "}
                      · {report.coverage.video_count} video
                    </p>
                    <p className="text-xs text-muted">
                      {report.summary.eligible_videos} video memenuhi syarat
                      perhitungan.
                      {report.coverage.status !== "complete" &&
                        " Histori belum lengkap untuk prediksi."}
                    </p>
                    {report.comparison && (
                      <p className="text-xs text-muted">
                        {report.comparison.status === "ready"
                          ? `Skor pembanding siap dari ${report.comparison.comparison_video_count} video terakhir yang memenuhi syarat.`
                          : report.comparison.message}
                      </p>
                    )}
                    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      {[
                        ["average_views", "Rata-rata views"],
                        ["historical_like_rate", "Rasio likes"],
                        ["historical_comment_rate", "Rasio komentar"],
                        ["historical_share_rate", "Rasio shares"],
                      ].map(([key, label]) => (
                        <div key={key}>
                          <dt className="text-xs text-muted">{label}</dt>
                          <dd className="mt-1 font-primary text-xl font-bold">
                            {report.summary[key] == null
                              ? "—"
                              : key === "average_views"
                                ? number(Math.round(report.summary[key]))
                                : (report.summary[key] * 100).toLocaleString(
                                    "id-ID",
                                    { maximumFractionDigits: 2 },
                                  ) + "%"}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {report.coverage.fetched_at && (
                      <p className="text-xs text-muted">
                        Data diambil{" "}
                        <WibDate value={report.coverage.fetched_at} />
                      </p>
                    )}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}
      {importVideo && (
        <ImportVideoDialog
          video={importVideo}
          current={rows.find((video) => video.id === importVideo.id)}
          reload={videos.refetch}
          onClose={() => setImportVideo(null)}
          onSaved={() => {
            setImportVideo(null);
            setNotice("Post berhasil dibuat dari video TikTok.");
          }}
        />
      )}
      {connectionResult === "recovery_pending" &&
        pendingRecovery &&
        !resolveRecovery.isSuccess && (
          <PostDialog
            title={
              pendingRecovery.replaces_connection
                ? "Ganti koneksi TikTok?"
                : "Pindahkan koneksi TikTok?"
            }
            busy={resolveRecovery.isPending}
            onRequestClose={() => {
              if (!resolveRecovery.isPending) resolveRecovery.mutate(false);
            }}
          >
            <dl className="space-y-3 text-sm">
              {pendingRecovery.replaces_connection && (
                <div>
                  <dt className="text-muted">Koneksi yang dilepas</dt>
                  <dd className="font-semibold">
                    {pendingRecovery.displaced_name || "Akun TikTok saat ini"}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-muted">Koneksi yang dipulihkan</dt>
                <dd className="font-semibold">
                  {pendingRecovery.display_name ||
                    "Akun TikTok yang baru Anda izinkan"}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-sm text-muted">
              Draft, jadwal, dan Post tetap tersimpan pada akun NobNob
              masing-masing.
            </p>
            {resolveRecovery.error && (
              <p role="alert" className="mt-4 text-sm text-danger">
                {resolveRecovery.error.message}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              {resolveRecovery.error?.code === "TIKTOK_RECOVERY_EXPIRED" ? (
                <a
                  href="/api/accounts/tiktok/connect"
                  className="px-4 py-2 text-sm font-semibold text-primary"
                >
                  Hubungkan TikTok kembali
                </a>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    disabled={resolveRecovery.isPending}
                    onClick={() => resolveRecovery.mutate(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    disabled={resolveRecovery.isPending}
                    onClick={() => resolveRecovery.mutate(true)}
                  >
                    {resolveRecovery.isPending
                      ? "Menyimpan…"
                      : pendingRecovery.replaces_connection
                        ? "Ganti dan Pulihkan"
                        : "Pindahkan Koneksi"}
                  </Button>
                </>
              )}
            </div>
          </PostDialog>
        )}
      {confirming && (
        <PostDialog
          title="Putuskan koneksi TikTok?"
          busy={disconnect.isPending}
          onRequestClose={() => {
            if (!disconnect.isPending) setConfirming(false);
          }}
        >
          <p className="text-sm leading-relaxed text-muted">
            NobNob akan berhenti menggunakan koneksi ini. Post yang telah Anda
            simpan tetap tersedia.
          </p>
          {disconnect.isError && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {disconnect.error.message}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <Button
              variant="secondary"
              disabled={disconnect.isPending}
              onClick={() => setConfirming(false)}
            >
              Batal
            </Button>
            <Button
              disabled={disconnect.isPending}
              onClick={() => disconnect.mutate()}
            >
              {disconnect.isPending ? "Memutuskan…" : "Putuskan Koneksi"}
            </Button>
          </div>
        </PostDialog>
      )}
    </>
  );
}
