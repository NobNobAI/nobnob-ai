"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useWorkspace } from "@/components/WorkspaceQueryProvider";
import NobNobBrand from "@/components/NobNobBrand";
import { invalidatePosts } from "../posts/queryKeys";
import { aiRequest, runAiMessage } from "./aiApi";
import { uuidSchema, sendMessageSchema } from "./aiSchema";
import RenameConversation from "./RenameConversation";
import DeleteConversation from "./DeleteConversation";
import ChatMarkdown from "./ChatMarkdown";
import { PostReviewCard, PredictionCard } from "./AiMessageCards";
import { Skeleton, SkeletonGroup, SkeletonRows } from "@/components/Skeleton";

function closeSessionMenu() {
  document.querySelector("[data-session-menu]:popover-open")?.hidePopover();
}

function positionSessionMenu(event) {
  const trigger = event.currentTarget;
  const menu = trigger.popoverTargetElement;
  const { top, right, bottom } = trigger.getBoundingClientRect();
  const openAbove = window.innerHeight - bottom < 96;
  menu.style.right = `${Math.max(8, Math.min(window.innerWidth - 168, window.innerWidth - right))}px`;
  menu.style.top = openAbove ? "auto" : `${bottom + 4}px`;
  menu.style.bottom = openAbove ? `${window.innerHeight - top + 4}px` : "auto";
}

function Icon({ children, className = "size-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
const toolStatus = {
  waiting_model: "Menunggu jawaban AI…",
  search_trends: "Mencari topik yang relevan…",
  search_information: "Mencari artikel…",
  read_web_page: "Membaca sumber…",
  get_performance_summary: "Merangkum performa konten…",
  get_trending_topics: "Mencari topik yang sedang tren…",
  compare_content_ideas: "Membandingkan ide konten…",
  predict_content_performance: "Menguji prediksi performa…",
  search_posts: "Mencari postingan yang cocok…",
  search_content_history: "Mencari topik di histori konten…",
  get_post: "Membaca detail postingan…",
  get_content_schedule: "Mengecek kalender konten…",
  get_content_performance: "Mengambil statistik video…",
  create_post: "Menyiapkan usulan postingan baru…",
  update_post: "Menyiapkan usulan perubahan…",
  delete_post: "Menyiapkan usulan hapus…",
  apply_post_proposal: "Menerapkan perubahan yang disetujui…",
  cancel_post_proposal: "Membatalkan usulan…",
  retry_provider: "Menyambungkan kembali ke AI…",
};
const readingMessage = "Membaca pesan…";

function updateConversationUrl(id, replace = false) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("conversation", id);
  else url.searchParams.delete("conversation");
  window.history[replace ? "replaceState" : "pushState"](null, "", url);
}

function readLastConversation(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveLastConversation(key, id) {
  try {
    if (id) window.localStorage.setItem(key, id);
    else window.localStorage.removeItem(key);
  } catch {
    // The URL still controls the conversation if browser storage is blocked.
  }
}

const starters = [
  {
    title: "Cari ide konten",
    description: "Temukan sudut cerita baru untuk usahamu.",
    prompt: "Bantu aku mencari ide konten untuk usahaku.",
    color: "bg-sky-soft",
    path: "M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 .7-1 2-1 2H9s0-1.3-1-2Z",
  },
  {
    title: "Susun script",
    description: "Dari ide sederhana jadi cerita yang utuh.",
    prompt: "Bantu aku menyusun konsep dan script video.",
    color: "bg-accent",
    path: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h5",
  },
  {
    title: "Tulis caption",
    description: "Lengkapi konten dengan kata yang pas.",
    prompt: "Bantu aku membuat caption dan hashtag untuk kontenku.",
    color: "bg-warning-soft",
    path: "M5 5h14v11H9l-4 4V5ZM9 9h6m-6 3h4",
  },
  {
    title: "Kembangkan ide",
    description: "Olah ide yang sudah ada menjadi lebih menarik.",
    prompt: "Aku punya ide konten. Bantu aku mengembangkannya.",
    color: "bg-success-soft",
    path: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z",
  },
];

const MAX_DRAFT_LENGTH = 10_000;
const quickPrompts = [
  ["Cari ide konten","Buat [jumlah ide] ide konten tentang [topik] untuk [target audiens]. Tujuannya [tujuan konten]. Sertakan pembuka singkat untuk tiap ide."],
  ["Riset topik dan tren","Riset [topik] untuk bahan konten. Cari tren yang relevan dengan [target audiens] dan sertakan sumbernya."],
  ["Tulis naskah dan caption","Tulis naskah video tentang [topik] dengan durasi [durasi] dan gaya [gaya bahasa]. Sertakan caption, hashtag, dan ajakan bertindak."],
  ["Cari konten lama","Cari hingga [jumlah Post] konten lama di akun saya yang berkaitan dengan [topik]. Ringkas hasilnya dan tampilkan metriknya jika tersedia."],
  ["Cek performa konten","Tinjau performa konten saya selama [periode]. Fokus pada [metrik] dan jelaskan pola yang bisa dipakai untuk konten berikutnya."],
  ["Bandingkan ide","Bandingkan [ide pertama] dan [ide kedua] untuk mencapai [tujuan konten]. Jelaskan kelebihan masing-masing dan pilih ide yang layak dicoba dulu."],
  ["Cek potensi tayangan","Cek potensi tayangan untuk [ide konten] dengan durasi [durasi] dan rencana unggah [tanggal dan jam WIB]. Gunakan histori akun saya sebagai pembanding."],
  ["Simpan atau jadwalkan Post","Siapkan Post berjudul [judul] dengan isi [konsep atau naskah]. Simpan sebagai [Draft atau Terjadwal]. Jika terjadwal, gunakan [tanggal dan jam WIB]. Tampilkan usulannya untuk saya konfirmasi."],
];

function positionQuickPrompts(event) {
  const { popoverTargetElement: menu } = event.currentTarget;
  const { left, top } = event.currentTarget.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(left, window.innerWidth - 296))}px`;
  menu.style.bottom = `${window.innerHeight - top + 8}px`;
  menu.style.maxHeight = `${Math.min(320, Math.max(0, top - 16))}px`;
}

function QuickPrompt({ draft, disabled, onSelect }) {
  const id = useId();
  const prefix = draft.trim() ? `${draft}\n\n` : "";
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        onClick={positionQuickPrompts}
        disabled={disabled}
        className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-muted hover:bg-accent hover:text-primary disabled:cursor-default disabled:opacity-50"
      >
        <Icon className="size-4">
          <path d="M12 7v6m-3-3h6m6 5a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </Icon>
        Quick Prompt
      </button>
      <div
        id={id}
        popover="auto"
        role="group"
        aria-label="Daftar Quick Prompt"
        className="fixed inset-auto m-0 w-72 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-card border border-border bg-surface p-1.5 text-foreground shadow-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {quickPrompts.map(([title, prompt]) => (
          <button
            key={title}
            type="button"
            disabled={disabled || prefix.length + prompt.length > MAX_DRAFT_LENGTH}
            onClick={(event) => {
              event.currentTarget.closest("[popover]").hidePopover();
              onSelect(prefix + prompt);
            }}
            className="block w-full cursor-pointer rounded-control px-3 py-2.5 text-left text-sm hover:bg-accent focus-visible:bg-accent disabled:cursor-default disabled:opacity-50"
          >
            {title}
          </button>
        ))}
      </div>
    </>
  );
}

export default function AiStudio() {
  const params = useSearchParams();
  const activeId = params.get("conversation") || null;
  const validId = !activeId || uuidSchema.safeParse(activeId).success;
  const { queryKeys, user } = useWorkspace();
  const lastConversationKey = `nobnob:ai-studio:last-conversation:${user.id}`;
  const client = useQueryClient();
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rename, setRename] = useState(null);
  const [deleteSession, setDeleteSession] = useState(null);

  const [sendError, setSendError] = useState("");
  const [pendingSend, setPendingSend] = useState(null);
  const [runStatus, setRunStatus] = useState(null);
  const [predictionsBySession, setPredictionsBySession] = useState({});
  const [runRetry, setRunRetry] = useState(null);
  const [stopping, setStopping] = useState(false);
  const [stoppedRun, setStoppedRun] = useState(null);
  const activeRun = useRef(null);
  const [proposalError, setProposalError] = useState(null);
  const [savingState, setSavingState] = useState(false);
  const composer = useRef(null);
  const scroll = useRef(null);
  const followReply = useRef(true);
  const scrollState = useRef({ id: null, last: null, prepend: null });
  const attempts = useRef({});
  const saving = useRef(false);
  const restoredConversation = useRef(null);
  const key = activeId || "new";
  const draft = drafts[key] || "";
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const conversations = useInfiniteQuery({
    queryKey: queryKeys.aiConversations(query),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      aiRequest(
        `?${new URLSearchParams({ q: query, page: String(pageParam) })}`,
        { signal },
      ),
    getNextPageParam: (last) =>
      last.meta.hasMore ? last.meta.page + 1 : undefined,
  });
  const history = useInfiniteQuery({
    queryKey: queryKeys.aiMessages(activeId),
    enabled: !!activeId && validId,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      aiRequest(
        `/${activeId}/messages${pageParam ? `?${new URLSearchParams(pageParam)}` : ""}`,
        { signal },
      ),
    getNextPageParam: (last) => last.meta.nextCursor || undefined,
  });
  const sendMutation = useMutation({
    mutationFn: ({ id, messageId, content, create }) =>
      aiRequest(create ? "" : `/${id}/messages`, {
        method: "POST",
        body: create
          ? { id, message_id: messageId, content }
          : { id: messageId, content },
      }),
    retry: false,
  });
  const renameMutation = useMutation({
    mutationFn: ({ id, title }) =>
      aiRequest(`/${id}`, { method: "PATCH", body: { title } }),
    retry: false,
  });
  const busy = savingState || sendMutation.isPending;
  const sessions = [
    ...new Map(
      (conversations.data?.pages.flatMap((page) => page.data) || []).map(
        (item) => [item.id, item],
      ),
    ).values(),
  ];
  const active = history.data?.pages[0]?.data.conversation;
  const historyErrorStatus = history.error?.status;
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("conversation")) return;
    const savedId = readLastConversation(lastConversationKey);
    if (!savedId) return;
    if (!uuidSchema.safeParse(savedId).success) {
      saveLastConversation(lastConversationKey, null);
      return;
    }
    restoredConversation.current = savedId;
    updateConversationUrl(savedId, true);
  }, [lastConversationKey]);
  useEffect(() => {
    if (!activeId) return;
    if (historyErrorStatus === 404) {
      if (readLastConversation(lastConversationKey) === activeId) saveLastConversation(lastConversationKey, null);
      if (restoredConversation.current === activeId) {
        restoredConversation.current = null;
        updateConversationUrl(null, true);
      }
    } else if (active?.id === activeId) {
      saveLastConversation(lastConversationKey, activeId);
    }
  }, [active?.id, activeId, historyErrorStatus, lastConversationKey]);
  const displayedId = activeId ?? (pendingSend?.create ? pendingSend.id : null);
  const visiblePending = pendingSend?.id === displayedId ? pendingSend : null;
  const activeProposal = history.data?.pages[0]?.meta.activeProposal;
  const sessionPredictions = predictionsBySession[activeId];
  const messages = [
    ...new Map(
      (
        history.data?.pages
          .toReversed()
          .flatMap((page) => page.data.messages) || []
      ).map((item) => [item.id, item]),
    ).values(),
  ];
  if (visiblePending && !messages.some(message => message.id === visiblePending.messageId)) {
    messages.push({ id: visiblePending.messageId, role: "user", content: visiblePending.content });
  }
  const latestMessage = messages.at(-1);
  const lastId = latestMessage?.stopped ? latestMessage.reply_to : latestMessage?.id;
  const stoppedLocally = stoppedRun?.id === activeId && stoppedRun.messageId === lastId;
  const retryStopped = latestMessage?.stopped || stoppedLocally;
  const showRunBubble = runStatus !== null &&
    runStatus.conversationId === displayedId && runStatus.messageId === lastId;
  const canStopReply = showRunBubble && !runStatus.awaitingSave;
  const streamedText = showRunBubble ? runStatus.text : "";
  const streamedCommentary = showRunBubble ? runStatus.commentary : null;
  useLayoutEffect(() => {
    const element = scroll.current;
    if (!element) return;
    const state = scrollState.current;
    if (state.id !== displayedId) element.scrollTop = element.scrollHeight;
    else if (state.prepend) {
      element.scrollTop =
        state.prepend.top + element.scrollHeight - state.prepend.height;
      state.prepend = null;
    } else if (state.last !== lastId || showRunBubble) element.scrollTop = element.scrollHeight;
    state.id = displayedId;
    state.last = lastId;
  }, [displayedId, lastId, history.data, showRunBubble]);
  useLayoutEffect(() => {
    const element = scroll.current;
    if ((streamedText || streamedCommentary?.length) && element && followReply.current) element.scrollTop = element.scrollHeight;
  }, [streamedText, streamedCommentary]);
  function setDraft(value) {
    setDrafts((current) => ({ ...current, [key]: value }));
    setSendError("");
  }
  function select(id, replace = false) {
    if (saving.current) return;
    restoredConversation.current = null;
    if (!id) saveLastConversation(lastConversationKey, null);
    setSendError("");
    setHistoryOpen(false);
    closeSessionMenu();
    updateConversationUrl(id, replace);
    composer.current?.focus();
  }
  async function respond(request) {
    followReply.current = true;
    const execution = { ...request, attemptId: crypto.randomUUID(), controller: new AbortController() };
    activeRun.current = execution;
    setStoppedRun(null);
    setRunStatus({
      conversationId: request.id, messageId: request.messageId,
      label: readingMessage, text: "", commentary: [],
    });
    try {
      const result = await runAiMessage(request.id, request.messageId, {
        attemptId: execution.attemptId,
        signal: execution.controller.signal,
        onStatus: (tool, { attempt, maxAttempts }) => {
          if (!tool) return;
          setRunStatus(current => {
            if (!current || (tool === "waiting_model" && current.tool && current.tool !== "waiting_model"))
              return current;
            const label = tool === "retry_provider" && Number.isInteger(attempt) && Number.isInteger(maxAttempts)
              ? "Menyambungkan kembali ke AI… (" + attempt + "/" + maxAttempts + ")"
              : Object.hasOwn(toolStatus, tool) ? toolStatus[tool] : "Memproses permintaan…";
            return { ...current, tool, label };
          });
        },
        onDelta: text => setRunStatus(current => current && {
          ...current, tool: "waiting_model", label: toolStatus.waiting_model,
          text: (current.text + text).slice(0, 10000),
        }),
        onReset: () => setRunStatus(current => current && { ...current, text: "" }),
        onCommentary: text => setRunStatus(current => current && {
          ...current, tool: "waiting_model", label: toolStatus.waiting_model,
          text: "", commentary: [...current.commentary, text],
        }),
      });
      if (typeof result.content === "string") {
        setRunStatus(current => current && { ...current, text: result.content, commentary: result.commentary ?? current.commentary });
      }
      if (result.assistant_message_id && result.predictions?.length) {
        setPredictionsBySession(current => ({
          ...current,
          [request.id]: { ...current[request.id], [result.assistant_message_id]: result.predictions },
        }));
      }
      setRunRetry(null);
      if (result.posts_changed) await invalidatePosts(client, user.id);
    } catch (error) {
      if (execution.controller.signal.aborted) return;
      setRunStatus(null);
      setRunRetry(request);
      const details = [error.code, error.requestId].filter(Boolean).join(" · ");
      setSendError(details ? error.message + " (" + details + ")" : error.message);
      // A disconnect can happen after a committed Post change.
      await invalidatePosts(client, user.id);
    } finally {
      try {
        await client.invalidateQueries({ queryKey: queryKeys.ai });
      } finally {
        if (activeRun.current === execution) {
          activeRun.current = null;
          setRunStatus(null);
        }
      }
    }
  }

  async function stopResponse() {
    const execution = activeRun.current;
    if (!execution || stopping) return;
    setStopping(true);
    setSendError("");
    try {
      const requestStop = () => aiRequest(`/${execution.id}/run/stop`, {
        method: "POST",
        body: { message_id: execution.messageId, attempt_id: execution.attemptId },
      });
      let { data } = await requestStop();
      execution.controller.abort();
      if (data.finalizing) {
        for (const delay of [200, 400, 800, 1600, 2400]) {
          await new Promise(resolve => setTimeout(resolve, delay));
          try { ({ data } = await requestStop()); } catch { break; }
          if (!data.finalizing) break;
        }
      }
      if (data.status === "stopped" || data.status === "not_running")
        setStoppedRun({ id: execution.id, messageId: execution.messageId });
      if (data.posts_changed) await invalidatePosts(client, user.id);
      await client.invalidateQueries({ queryKey: queryKeys.ai });
    } catch (error) {
      setSendError(error.message);
    } finally {
      setStopping(false);
    }
  }
  async function retryResponse(request) {
    if (saving.current || stopping) return;
    saving.current = true;
    setSavingState(true);
    setSendError("");
    try {
      await respond(request);
    } finally {
      saving.current = false;
      setSavingState(false);
    }
  }
  async function decideProposal(proposalId, action) {
    if (saving.current || !activeId) return;
    saving.current = true;
    setSavingState(true);
    setProposalError(null);
    try {
      const { data } = await aiRequest(`/${activeId}/proposal`, {
        method: "POST",
        body: { proposal_id: proposalId, action },
      });
      if (data.posts_changed) await invalidatePosts(client, user.id);
    } catch (error) {
      setProposalError({ conversationId: activeId, message: error.message });
      await invalidatePosts(client, user.id);
    } finally {
      await client.invalidateQueries({ queryKey: queryKeys.ai });
      saving.current = false;
      setSavingState(false);
    }
  }
  async function send(event) {
    event.preventDefault();
    if (saving.current || stopping) return;
    setRunRetry(null);
    setProposalError(null);
    const parsed = sendMessageSchema.shape.content.safeParse(draft);
    if (!parsed.success) {
      setSendError(parsed.error.issues[0].message);
      return;
    }
    const content = parsed.data;
    let request = attempts.current[key];
    if (!request || request.content !== content)
      request = {
        id: activeId || crypto.randomUUID(),
        messageId: crypto.randomUUID(),
        content,
        create: !activeId,
      };
    attempts.current[key] = request;
    saving.current = true;
    setSavingState(true);
    setSendError("");
    setPendingSend(request);
    setDrafts(current => ({ ...current, [key]: "" }));
    setRunStatus({
      conversationId: request.id, messageId: request.messageId,
      label: "Mengirim pesan…", text: "", commentary: [], awaitingSave: true,
    });
    try {
      const { data: { conversation, message } } = await sendMutation.mutateAsync(request);
      delete attempts.current[key];
      client.setQueryData(queryKeys.aiMessages(conversation.id), cached => {
        const [firstPage, ...olderPages] = cached?.pages ?? [];
        const savedMessages = firstPage?.data.messages ?? [];
        return {
          pages: [{
            data: { conversation, messages: savedMessages.some(item => item.id === message.id) ? savedMessages : [...savedMessages, message] },
            meta: firstPage?.meta ?? { nextCursor: null },
          }, ...olderPages],
          pageParams: cached?.pageParams ?? [null],
        };
      });
      if (request.create && window.location.pathname === "/dashboard/ai-studio" &&
          !new URLSearchParams(window.location.search).get("conversation")) {
        updateConversationUrl(conversation.id);
        void client.invalidateQueries({ queryKey: [...queryKeys.ai, "conversations"] });
      }
      await respond(request);
      composer.current?.focus();
    } catch (error) {
      setRunStatus(null);
      if (attempts.current[key] === request) setDrafts(current => ({ ...current, [key]: draft }));
      setSendError(error.message);
    } finally {
      setPendingSend(null);
      saving.current = false;
      setSavingState(false);
    }
  }
  async function older() {
    if (!scroll.current || history.isFetchingNextPage) return;
    scrollState.current.prepend = {
      top: scroll.current.scrollTop,
      height: scroll.current.scrollHeight,
    };
    const result = await history.fetchNextPage();
    if (result.isError) scrollState.current.prepend = null;
  }
  async function saveTitle(title) {
    await renameMutation.mutateAsync({ id: rename.id, title });
    await client.invalidateQueries({ queryKey: queryKeys.ai });
    setRename(null);
  }
  async function removeSession(id) {
    if (saving.current) return;
    saving.current = true;
    setSavingState(true);
    try {
      await aiRequest(`/${id}`, { method: "DELETE" });
      if (readLastConversation(lastConversationKey) === id) saveLastConversation(lastConversationKey, null);
      await client.cancelQueries({ queryKey: queryKeys.aiMessages(id) });
      client.removeQueries({ queryKey: queryKeys.aiMessages(id) });
      const listKey = [...queryKeys.ai, "conversations"];
      client.setQueriesData({ queryKey: listKey }, (cached) => cached && ({
        ...cached,
        pages: cached.pages.map(page => ({ ...page, data: page.data.filter(session => session.id !== id) })),
      }));
      setDrafts(current => Object.fromEntries(Object.entries(current).filter(([sessionId]) => sessionId !== id)));
      setPredictionsBySession(current => Object.fromEntries(Object.entries(current).filter(([sessionId]) => sessionId !== id)));
      delete attempts.current[id];
      setRunRetry(current => current?.id === id ? null : current);
      setDeleteSession(null);
      void client.invalidateQueries({ queryKey: listKey });
    } finally {
      saving.current = false;
      setSavingState(false);
    }
    if (id === activeId) select(null, true);
  }
  useEffect(() => {
    window.addEventListener("resize", closeSessionMenu);
    return () => window.removeEventListener("resize", closeSessionMenu);
  }, []);

  const unavailable = !!activeId && (!validId || !active || history.isError);
  return (
    <div className="relative flex h-[calc(100dvh-54px)] min-w-0 overflow-hidden min-[761px]:h-[calc(100dvh-40px)] min-[761px]:rounded-card min-[761px]:border min-[761px]:border-border min-[761px]:bg-surface">
      {historyOpen && (
        <button
          type="button"
          aria-label="Tutup riwayat percakapan"
          onClick={() => { closeSessionMenu(); setHistoryOpen(false); }}
          className="absolute inset-0 z-20 bg-foreground/20 min-[1061px]:hidden"
        />
      )}
      <aside
        id="ai-history"
        aria-label="Riwayat percakapan"
        className={`${historyOpen ? "absolute inset-y-0 left-0 z-30 flex w-[min(280px,85vw)] shadow-xl" : "hidden"} shrink-0 flex-col border-r border-border bg-surface p-4 min-[1061px]:static min-[1061px]:flex min-[1061px]:w-[244px] min-[1061px]:shadow-none`}
      >
        <div className="mb-6 flex items-center justify-between gap-2">
          <span className="font-primary text-lg font-semibold">AI Studio</span>
          <button
            type="button"
            aria-label="Tutup riwayat"
            onClick={() => { closeSessionMenu(); setHistoryOpen(false); }}
            className="grid size-9 place-items-center rounded-control text-muted hover:bg-background min-[1061px]:hidden"
          >
            <Icon>
              <path d="m6 6 12 12M18 6 6 18" />
            </Icon>
          </button>
        </div>
        <label className="mb-3 flex items-center gap-2 rounded-control border border-border px-3 py-2.5 text-muted">
          <Icon className="size-4 shrink-0">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m16 16 4 4" />
          </Icon>
          <input
            aria-label="Cari percakapan"
            placeholder="Cari percakapan"
            value={search}
            maxLength={160}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 w-full bg-transparent text-xs text-foreground outline-none"
          />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => select(null)}
          className="flex min-h-11 items-center justify-between rounded-control bg-sidebar-active px-3 text-sm font-medium text-sidebar-active-foreground hover:bg-sidebar disabled:opacity-50"
        >
          Chat Baru{" "}
          <Icon className="size-4">
            <path d="M12 5v14M5 12h14" />
          </Icon>
        </button>
        <p className="mt-7 mb-3 px-2 text-[11px] font-medium text-muted">
          Percakapan
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto" onScroll={closeSessionMenu}>
          {conversations.isPending && (
            <SkeletonGroup label="Memuat percakapan…" className="px-2">
              <SkeletonRows count={3} />
            </SkeletonGroup>
          )}
          {conversations.isError && (
            <div role="alert" className="space-y-2 px-2 text-xs text-danger">
              <p>{conversations.error.message}</p>
              <button
                type="button"
                onClick={() => conversations.refetch()}
                className="cursor-pointer underline"
              >
                Coba lagi
              </button>
            </div>
          )}
          {!conversations.isPending &&
            !conversations.isError &&
            !sessions.length && (
              <p className="px-2 text-xs leading-6 text-muted">
                {query
                  ? "Percakapan tidak ditemukan."
                  : "Belum ada percakapan."}
              </p>
            )}
          <ul className="space-y-1">
            {sessions.map((session) => (
              <li
                key={session.id}
                className={`flex w-full items-center rounded-control pr-1 transition-colors hover:bg-background ${activeId === session.id ? "bg-accent text-primary" : ""}`}
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => select(session.id)}
                  aria-current={activeId === session.id ? "true" : undefined}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-control px-2 py-3 text-left text-xs disabled:opacity-50"
                >
                  <Icon className="size-4 shrink-0">
                    <path d="M4 4h16v12H9l-5 4V4Z" />
                  </Icon>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{session.title}</span>
                    <time
                      dateTime={session.updated_at}
                      className="mt-1 block text-[10px] text-muted"
                    >
                      {new Date(session.updated_at).toLocaleString("id-ID", {
                        timeZone: "Asia/Jakarta",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      WIB
                    </time>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Opsi sesi ${session.title}`}
                  popoverTarget={`ai-session-menu-${session.id}`}
                  disabled={busy}
                  onClick={positionSessionMenu}
                  className="mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-control text-muted hover:bg-sidebar-active disabled:opacity-50"
                >
                  <Icon className="size-4">
                    <path d="M5 12h.01M12 12h.01M19 12h.01" />
                  </Icon>
                </button>
                <div id={`ai-session-menu-${session.id}`} data-session-menu="" popover="auto"
                  className="fixed inset-auto m-0 w-40 rounded-control border border-border bg-surface p-1 text-foreground shadow-lg">
                  <div className="grid">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => { closeSessionMenu(); setRename(session); }}
                      className="cursor-pointer rounded-control px-3 py-2 text-left text-xs hover:bg-accent disabled:opacity-50"
                    >
                      Ganti judul
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => { closeSessionMenu(); setDeleteSession(session); }}
                      className="cursor-pointer rounded-control px-3 py-2 text-left text-xs text-danger hover:bg-danger-soft disabled:opacity-50"
                    >
                      Hapus sesi
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {conversations.hasNextPage && (
            <button
              type="button"
              disabled={
                conversations.isFetchingNextPage || query !== search.trim()
              }
              onClick={() => conversations.fetchNextPage()}
              className="mt-3 w-full cursor-pointer py-2 text-xs text-primary disabled:opacity-50"
            >
              {conversations.isFetchingNextPage ? "Memuat…" : "Muat lainnya"}
            </button>
          )}
        </div>
      </aside>
      <section
        className="flex min-w-0 flex-1 flex-col bg-background/60"
        aria-label="Chat AI Studio"
      >
        <header className="flex min-h-16 shrink-0 items-center gap-3 border-b border-border/60 px-4 sm:px-6">
          <button
            type="button"
            aria-label="Buka riwayat percakapan"
            aria-controls="ai-history"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen(true)}
            className="grid size-10 shrink-0 place-items-center rounded-control text-muted hover:bg-accent min-[1061px]:hidden"
          >
            <Icon>
              <path d="M4 5h16v14H4zM9 5v14" />
            </Icon>
          </button>
          <div className="min-w-0 py-3">
            <p className="truncate text-xs text-muted">
              {active?.title || (activeId ? "Percakapan" : "Percakapan baru")}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => select(null)}
            aria-label="Mulai chat baru"
            className="ml-auto grid size-10 shrink-0 place-items-center rounded-control text-muted hover:bg-accent disabled:opacity-50"
          >
            <Icon>
              <path d="M12 5v14M5 12h14" />
            </Icon>
          </button>
        </header>
        <div
          ref={scroll}
          onScroll={event => {
            const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
            followReply.current = scrollHeight - scrollTop - clientHeight < 64;
          }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-8 sm:px-8"
          aria-live="polite"
        >
          {displayedId ? (
            <div className="mx-auto flex max-w-[760px] flex-col gap-5">
              {!validId && (
                <p role="alert" className="text-sm text-danger">
                  Percakapan tidak ditemukan.
                </p>
              )}
              {validId && history.isPending && !visiblePending && (
                <SkeletonGroup label="Memuat pesan…">
                  <div className="grid gap-4">
                    <Skeleton className="ml-auto h-10 w-2/5 rounded-card" />
                    <Skeleton className="h-20 w-4/5 rounded-card" />
                    <Skeleton className="ml-auto h-10 w-1/3 rounded-card" />
                  </div>
                </SkeletonGroup>
              )}
              {history.isError && (
                <div role="alert" className="space-y-2 text-sm text-danger">
                  <p>{history.error.message}</p>
                  {history.error.status !== 404 && (
                    <button
                      type="button"
                      onClick={() => history.refetch()}
                      className="cursor-pointer underline"
                    >
                      Coba lagi
                    </button>
                  )}
                </div>
              )}
              {history.hasNextPage && (
                <button
                  type="button"
                  disabled={history.isFetchingNextPage}
                  onClick={older}
                  className="mx-auto cursor-pointer text-xs text-primary disabled:opacity-50"
                >
                  {history.isFetchingNextPage
                    ? "Memuat…"
                    : "Muat pesan sebelumnya"}
                </button>
              )}
              {messages.map((message) => (
                <div
                  key={message.id}
                  data-message-id={message.id}
                  className={`${message.role === "user" ? "ml-auto rounded-2xl rounded-br-sm bg-sidebar px-4 py-2 whitespace-pre-wrap" : "mr-auto w-full"} max-w-[90%] wrap-anywhere text-sm leading-6`}
                >
                  {message.role === "user" ? message.content :
                    <div>
                      {message.stopped && <p className="mb-1 text-xs font-medium text-muted">Dihentikan</p>}
                      {message.commentary?.map(text => (
                        <div key={text} className="mb-2 text-muted"><ChatMarkdown content={text} /></div>
                      ))}
                      <ChatMarkdown content={message.content} />
                    </div>}
                  {(sessionPredictions?.[message.id]?.length || message.id === activeProposal?.messageId) ? (
                    <div className="mt-4 grid min-w-0 gap-4">
                      {sessionPredictions?.[message.id]?.map((result, index) => <PredictionCard key={index} result={result} />)}
                      {message.id === activeProposal?.messageId && (
                        <PostReviewCard proposal={activeProposal} busy={busy} onDecision={decideProposal} />
                      )}
                    </div>
                  ) : null}
                </div>
              ))}
              {showRunBubble && (
                <div className="mr-auto w-full max-w-[90%] space-y-2 text-sm leading-6">
                  {streamedCommentary?.map(text => (
                    <div key={text} className="text-muted"><ChatMarkdown content={text} /></div>
                  ))}
                  {streamedText && <div aria-hidden="true"><ChatMarkdown content={streamedText} /></div>}
                  {(!streamedText || runStatus.tool === "retry_provider") && (
                    <div role="status" className="flex items-center gap-2 text-xs leading-5 text-muted">
                      <span aria-hidden="true" className="flex shrink-0 items-center gap-1.5 text-primary">
                        <span className="size-1.5 rounded-full bg-current motion-safe:animate-bounce" />
                        <span className="size-1.5 rounded-full bg-current motion-safe:animate-bounce [animation-delay:120ms]" />
                        <span className="size-1.5 rounded-full bg-current motion-safe:animate-bounce [animation-delay:240ms]" />
                      </span>
                      <span>{runStatus.label}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto flex min-h-full max-w-[820px] flex-col justify-center pb-6">
              <NobNobBrand className="mb-7 text-2xl" />
              <h1 className="font-primary text-[clamp(24px,3vw,36px)] leading-snug font-semibold tracking-tight">
                Ada ide apa hari ini?
              </h1>
              <p className="mt-3 text-sm leading-7 text-muted">
                Ruang untuk merancang cerita berikutnya dari usahamu.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
                {starters.map((starter) => (
                  <button
                    type="button"
                    key={starter.title}
                    disabled={busy}
                    onClick={() => {
                      setDraft(starter.prompt);
                      composer.current?.focus();
                    }}
                    className="flex min-h-[148px] flex-col items-start rounded-card border border-border bg-surface p-4 text-left transition-colors hover:border-primary/40 hover:bg-accent/40 disabled:opacity-50"
                  >
                    <span
                      className={`mb-4 grid size-8 place-items-center rounded-control text-foreground ${starter.color}`}
                    >
                      <Icon className="size-[18px]">
                        <path d={starter.path} />
                      </Icon>
                    </span>
                    <span className="text-xs font-semibold">
                      {starter.title}
                    </span>
                    <span className="mt-2 text-[11px] leading-5 text-muted">
                      {starter.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="shrink-0 px-4 pt-2 pb-5 sm:px-8 sm:pb-7">
          {proposalError?.conversationId === activeId && (
            <p role="alert" className="mx-auto mb-3 max-w-[820px] text-xs text-danger">{proposalError.message}</p>
          )}
          {!busy && !sendError && (latestMessage?.role === "user" || retryStopped) && (
            <button type="button" className="mx-auto mb-3 block text-xs text-primary underline"
              onClick={() => retryResponse({ id: activeId, messageId: lastId })}>
              {retryStopped ? "Coba lagi" : "Lanjutkan jawaban"}
            </button>
          )}
          {sendError && (
            <div
              role="alert"
              className="mx-auto mb-3 flex max-w-[820px] items-center gap-3 text-xs text-danger"
            >
              <p className="flex-1">{sendError}</p>
              <button
                type="button"
                disabled={(busy && !runStatus) || stopping}
                onClick={runStatus ? stopResponse : runRetry?.id === activeId ? () => retryResponse(runRetry) : send}
                className="cursor-pointer underline"
              >
                Coba lagi
              </button>
            </div>
          )}
          <form
            onSubmit={send}
            className="mx-auto max-w-[820px] rounded-2xl border border-border bg-surface p-3 shadow-xs focus-within:border-primary/40"
          >
            <textarea
              ref={composer}
              aria-label="Pesan untuk NobNob"
              placeholder="Tulis idemu di sini…"
              value={draft}
              disabled={busy || unavailable}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                if (draft.trim() && !busy && !unavailable) event.currentTarget.form?.requestSubmit();
              }}
              maxLength={MAX_DRAFT_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              rows={1}
              className="max-h-36 min-h-6 w-full resize-none [field-sizing:content] bg-transparent px-1 text-sm leading-6 outline-none disabled:opacity-50"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <QuickPrompt
                draft={draft}
                disabled={busy || unavailable}
                onSelect={(value) => {
                  setDraft(value);
                  composer.current?.focus();
                }}
              />
              <button
                key={canStopReply ? "stop" : "send"}
                type={canStopReply ? "button" : "submit"}
                aria-label={canStopReply ? "Hentikan jawaban" : "Kirim pesan"}
                onClick={canStopReply ? stopResponse : undefined}
                disabled={stopping || (!canStopReply && (!draft.trim() || busy || unavailable))}
                className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover disabled:cursor-default disabled:opacity-35"
              >
                <Icon className="size-[18px]">
                  {canStopReply ? <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /> :
                    <path d="m5 12 7-7 7 7M12 5v14" />}
                </Icon>
              </button>
            </div>
          </form>
        </div>
      </section>
      {deleteSession && (
        <DeleteConversation
          conversation={deleteSession}
          onDelete={removeSession}
          onClose={() => setDeleteSession(null)}
        />
      )}
      {rename && (
        <RenameConversation
          conversation={rename}
          onSave={saveTitle}
          onClose={() => setRename(null)}
        />
      )}
    </div>
  );
}
