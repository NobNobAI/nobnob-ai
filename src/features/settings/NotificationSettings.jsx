"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/Controls";
import { SkeletonFields, SkeletonGroup } from "@/components/Skeleton";
import { QueryError } from "@/features/posts/PostsUi";

function pushKey(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

function canSubscribe() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function isSameKey(subscription, key) {
  const current = subscription.options.applicationServerKey;
  return current && new Uint8Array(current).length === key.length &&
    new Uint8Array(current).every((byte, index) => byte === key[index]);
}

async function subscribe(publicKey) {
  if (!canSubscribe()) throw new Error("Browser ini belum mendukung pengingat. Di iPhone atau iPad, tambahkan NobNob ke Layar Utama lalu buka dari sana.");
  if (await Notification.requestPermission() !== "granted") {
    throw new Error("Izin notifikasi belum diberikan. Periksa pengaturan browser dan perangkat.");
  }
  await navigator.serviceWorker.register("/upload-reminders-sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const key = pushKey(publicKey);
  let subscription = await pushManager.getSubscription();
  if (subscription && !isSameKey(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  return subscription ?? pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

export default function NotificationSettings({ userId, request }) {
  const client = useQueryClient();
  const queryKey = [userId, "settings", "notifications"];
  const query = useQuery({
    queryKey, queryFn: ({ signal }) => request("notifications", { signal }),
    refetchInterval: data => data.state.data?.pending ? 5000 : false,
  });
  const saving = useMutation({
    mutationFn: async (action) => {
      const subscription = action === "enable" ? (await subscribe(query.data.publicKey)).toJSON() : undefined;
      await request("notifications", { method: "POST", body: { action, ...(subscription && { subscription }) } });
      if (action === "disable" && canSubscribe()) {
        try {
          const registration = await navigator.serviceWorker.getRegistration();
          await (await registration?.pushManager.getSubscription())?.unsubscribe();
        } catch {
          // The server already disabled delivery to all of this account's devices.
        }
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });

  if (query.isPending) return <SkeletonGroup label="Memuat pengaturan notifikasi"><SkeletonFields count={2} /></SkeletonGroup>;
  if (query.isError) return <QueryError error={query.error} retry={() => query.refetch()} />;
  const state = query.data;
  return <div className="space-y-4">
    <div>
      <h2 className="font-semibold">Pengingat unggah</h2>
      <p className="mt-1 text-sm text-muted">Dapatkan pengingat 10 menit sebelum jadwal dan saat waktunya unggah.</p>
    </div>
    {!state.available ? <p className="text-sm text-muted">Pengingat unggah belum tersedia.</p> : <>
      <p className="text-sm text-muted">{state.device_enabled ? "Aktif di perangkat ini." :
        state.enabled ? "Pengingat aktif. Anda dapat menambah perangkat ini." :
        "Aktifkan untuk semua Post Terjadwal."}</p>
      {!state.device_enabled && <p className="text-sm text-muted">Di iPhone atau iPad, tambahkan NobNob ke Layar Utama lalu aktifkan pengingat dari sana.</p>}
      {saving.error && <p role="alert" className="text-sm text-danger">{saving.error.message}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {!state.device_enabled && <Button disabled={saving.isPending} onClick={() => saving.mutate("enable")}>
          {state.enabled ? "Aktifkan di perangkat ini" : "Aktifkan pengingat"}
        </Button>}
        {state.enabled && <Button variant="secondary" disabled={saving.isPending} onClick={() => saving.mutate("disable")}>
          Nonaktifkan pengingat
        </Button>}
        {state.enabled && state.pending && <Button variant="secondary" disabled={saving.isPending} onClick={() => saving.mutate("retry")}>
          Coba jadwalkan ulang pengingat
        </Button>}
      </div>
    </>}
  </div>;
}
