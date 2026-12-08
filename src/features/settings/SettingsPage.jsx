"use client";

import { SkeletonFields, SkeletonGroup } from "@/components/Skeleton";

import NotificationSettings from "./NotificationSettings";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, TextInput } from "@/components/Controls";
import { useWorkspace } from "@/components/WorkspaceQueryProvider";
import { Card, PostHeader, QueryError, controlClass } from "@/features/posts/PostsUi";

async function settingsRequest(path, { method = "GET", body, signal } = {}) {
  const response = await fetch("/api/settings/" + path, {
    method, signal, cache: "no-store",
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.data) {
    if (response.status === 401) window.location.replace("/login");
    const detail = Object.values(result?.error?.fields ?? {})[0];
    throw new Error(detail || result?.error?.message || "Pengaturan belum dapat diproses. Coba lagi.");
  }
  return result.data;
}

function Notice({ notice }) {
  if (!notice) return null;
  return notice.error
    ? <p role="alert" className="text-sm text-danger">{notice.text}</p>
    : <p role="status" className="text-sm text-success">{notice.text}</p>;
}

function TextAreaField({ label, ...props }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <textarea className={controlClass + " min-h-24 resize-y leading-6"} {...props} />
    </label>
  );
}

function BusinessForm({ business }) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: business.name, description: business.description ?? "", preference: business.preference ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  function field(name) {
    return {
      name, value: values[name], disabled: saving,
      onChange: event => {
        setNotice(null);
        setValues(current => ({ ...current, [name]: event.target.value }));
      },
    };
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const { name, description, preference } = await settingsRequest("business", { method: "PATCH", body: values });
      setValues({ name, description, preference });
      router.refresh();
      setNotice({ text: "Profil usaha tersimpan." });
    } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid max-w-2xl gap-5">
      <TextInput label="Nama usaha" required maxLength={160} {...field("name")} />
      <TextAreaField label="Deskripsi usaha (opsional)" maxLength={5000} {...field("description")} />
      <TextAreaField label="Preferensi konten (opsional)" maxLength={5000} {...field("preference")} />
      <Notice notice={notice} />
      <div><Button type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan profil"}</Button></div>
    </form>
  );
}

function AiForm({ config, onSave }) {
  const [saved, setSaved] = useState(config);
  const [endpoint, setEndpoint] = useState(config.endpoint ?? "");
  const [model, setModel] = useState(config.model ?? "");
  const [key, setKey] = useState("");
  const [operation, setOperation] = useState("");
  const [notice, setNotice] = useState(null);
  const dirty = endpoint.trim() !== (saved.endpoint ?? "") ||
    model.trim() !== (saved.model ?? "") || key.trim() !== "";
  const configured = saved.endpoint && saved.model && saved.has_api_key;

  async function perform(action) {
    if (action === "clear" && !window.confirm(dirty
      ? "Hapus API key dan simpan endpoint serta model yang terisi?"
      : "Hapus API key yang tersimpan?")) return;
    setOperation(action);
    setNotice(null);
    try {
      if (action === "test") {
        await settingsRequest("ai/test", { method: "POST" });
        setNotice({ text: "Koneksi berhasil." });
      } else {
        const data = await settingsRequest("ai", {
          method: "PUT",
          body: {
            endpoint: endpoint.trim() || null, model: model.trim() || null,
            ...(action === "clear" ? { api_key: null } : key.trim() ? { api_key: key.trim() } : {}),
          },
        });
        onSave(data);
        setSaved(data);
        setEndpoint(data.endpoint ?? "");
        setModel(data.model ?? "");
        setKey("");
        setNotice({ text: action === "clear" ? "API key dihapus." : "Konfigurasi AI tersimpan." });
      }
    } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally {
      setOperation("");
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void perform("save"); }} className="grid max-w-2xl gap-5">
      <TextInput
        label="Endpoint" name="endpoint" type="url" maxLength={500} value={endpoint}
        onChange={event => { setEndpoint(event.target.value); setNotice(null); }}
        placeholder="https://api.example.com/v1" disabled={!!operation}
      />
      <TextInput
        label="Model" name="model" maxLength={160} value={model}
        onChange={event => { setModel(event.target.value); setNotice(null); }} disabled={!!operation}
      />
      <div className="space-y-2">
        <TextInput
          label={saved.has_api_key ? "API key baru" : "API key"} name="api_key" type="password"
          autoComplete="new-password" autoCapitalize="none" spellCheck={false} maxLength={2000} value={key}
          onChange={event => { setKey(event.target.value); setNotice(null); }} disabled={!!operation}
        />
        {saved.has_api_key && <p className="text-sm text-muted">API key tersimpan</p>}
      </div>
      {dirty && configured && <p className="text-sm text-muted">Simpan perubahan sebelum mengetes koneksi.</p>}
      <Notice notice={notice} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!!operation || !dirty}>{operation === "save" ? "Menyimpan…" : "Simpan konfigurasi"}</Button>
        <Button variant="secondary" disabled={!!operation || !configured || dirty} onClick={() => perform("test")}>
          {operation === "test" ? "Mengetes…" : "Tes Koneksi"}
        </Button>
        {saved.has_api_key && (
          <Button variant="secondary" disabled={!!operation} onClick={() => perform("clear")}>
            {operation === "clear" ? "Menghapus…" : "Hapus API key"}
          </Button>
        )}
      </div>
    </form>
  );
}

function AiSettings({ userId }) {
  const client = useQueryClient();
  const queryKey = ["settings", userId, "ai"];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => settingsRequest("ai", { signal }),
    staleTime: 0,
  });
  if (query.isPending) return <SkeletonGroup label="Memuat konfigurasi AI"><SkeletonFields /></SkeletonGroup>;
  if (query.isError) return <QueryError error={query.error} retry={() => query.refetch()} />;
  return <AiForm config={query.data} onSave={data => client.setQueryData(queryKey, data)} />;
}

const tabs = [{ id: "business", label: "Profil Usaha" }, { id: "ai", label: "AI Studio" }];

export default function SettingsPage() {
  const { user, business } = useWorkspace();
  const [activeTab, setActiveTab] = useState("business");
  const id = useId();
  const settingsTabs = [...tabs, { id: "notifications", label: "Notifikasi" }];

  return (
    <>
      <PostHeader title="Settings" description="Kelola profil usaha, preferensi konten, dan konfigurasi AI." />
      <Card>
        <div role="tablist" aria-label="Pengaturan" className="mb-6 flex flex-wrap gap-2">
          {settingsTabs.map(tab => (
            <button
              key={tab.id} id={id + "-" + tab.id} type="button" role="tab"
              aria-selected={activeTab === tab.id} aria-controls={id + "-panel-" + tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={"min-h-11 rounded-control px-3 text-sm font-bold " +
                (activeTab === tab.id ? "bg-sidebar-active text-sidebar-active-foreground" : "text-muted hover:bg-accent")}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {settingsTabs.map(tab => (
          <div
            key={tab.id} id={id + "-panel-" + tab.id} role="tabpanel"
            aria-labelledby={id + "-" + tab.id} hidden={activeTab !== tab.id}
          >
            {activeTab === tab.id && (tab.id === "business"
              ? <BusinessForm business={business} />
              : tab.id === "ai" ? <AiSettings userId={user.id} />
              : <NotificationSettings userId={user.id} request={settingsRequest} />)}
          </div>
        ))}
      </Card>
    </>
  );
}
