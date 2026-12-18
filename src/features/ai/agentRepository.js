import pg from "pg";
import { ApiError } from "../../lib/api/errors.js";

const RUN_LEASE_SECONDS = 90;
const MAX_TRANSACTION_ATTEMPTS = 3;

let pool;
export function getAiPool() {
  if (pool) return pool;
  try {
    const url = new URL(process.env.AI_DATABASE_URL);
    if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      url.username.split(".")[0] !== "nobnob_ai_backend") throw new Error();
    for (const key of [...url.searchParams.keys()]) if (key.startsWith("ssl")) url.searchParams.delete(key);
    const ca = (process.env.AI_DATABASE_CA || process.env.SUPABASE_DATABASE_CA || process.env.TIKTOK_DATABASE_CA)?.replace(/\\n/g, "\n");
    pool = new pg.Pool({
      connectionString: url.href, max: 2, connectionTimeoutMillis: 5000,
      statement_timeout: 5000, query_timeout: 6000, ssl: { rejectUnauthorized: true, ...(ca && { ca }) },
    });
    pool.on("error", () => {});
    return pool;
  } catch {
    throw new ApiError(503, "AI_STORAGE_UNAVAILABLE", "Penyimpanan AI Studio belum dikonfigurasi.");
  }
}

const postColumns = new Set([
  "title", "content", "duration_seconds", "caption", "hashtags", "scheduled_at", "status", "video_url",
]);

async function applyPost(db, userId, proposal) {
  const { tool, changes, post_id: postId, version } = proposal;
  const { prediction: legacyPrediction, ...post } = changes ?? {};
  const entries = Object.entries(post);
  if (entries.some(([name]) => !postColumns.has(name))) throw new Error("Invalid proposal");
  if (tool === "create_post") {
    const result = await db.query(
      "insert into public.posts (user_id," + entries.map(([name]) => name).join(",") + ") values (" +
      [userId, ...entries.map(([, value]) => value)].map((_, index) => "$" + (index + 1)).join(",") + ") returning id",
      [userId, ...entries.map(([, value]) => value)],
    );
    return result.rows[0].id;
  }
  const where = " where id = $1 and user_id = $2 and updated_at = $3::timestamptz returning id";
  if (tool === "delete_post")
    return (await db.query("delete from public.posts" + where, [postId, userId, version])).rows[0]?.id;
  if (tool !== "update_post") throw new Error("Invalid proposal");
  if (!entries.length) return;
  const assignments = entries.map(([name], index) => name + " = $" + (index + 4));
  if (proposal.invalidate_prediction || legacyPrediction?.status === "stale") {
    assignments.push("prediction = jsonb_set(prediction, '{status}', '\"stale\"'::jsonb)");
  }
  return (await db.query(
    "update public.posts set " + assignments.join(",") + where,
    [postId, userId, version, ...entries.map(([, value]) => value)],
  )).rows[0]?.id;
}

export function createAgentRepository(userId, conversationId, messageId, database = getAiPool()) {
  const ids = [userId, conversationId, messageId];
  async function transaction(callback) {
    for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt++) {
      let db;
      let discard = false;
      try {
        db = await database.connect();
        await db.query("begin");
        await db.query("select set_config('nobnob.ai_user_id', $1, true)", [userId]);
        await db.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", ["nobnob:ai:" + conversationId]);
        const result = await callback(db);
        await db.query("commit");
        return result;
      } catch (error) {
        if (db) {
          try { await db.query("rollback"); }
          catch { discard = true; }
        }
        if (error instanceof ApiError) throw error;
        // These SQLSTATEs mean PostgreSQL aborted the transaction before commit.
        const retryable = error.code === "40001" || error.code === "40P01";
        if (!retryable || discard || attempt === MAX_TRANSACTION_ATTEMPTS) {
          throw new ApiError(503, "AI_STORAGE_UNAVAILABLE", "Penyimpanan AI Studio belum dapat diakses. Coba lagi.");
        }
      } finally {
        db?.release(discard);
      }
    }
  }
  async function decide(db, proposal, proposalId, approved) {
    let postId;
    let content = "Usulan dibatalkan.";
    if (approved && proposal.tool === "link_video") {
      content = "Buka Post Terjadwal, pilih Tandai Sudah Upload, lalu pilih video dari akun TikTok terhubung.";
    } else if (approved && proposal.tool === "create_post" && proposal.changes?.status === "scheduled" &&
      !(Date.parse(proposal.changes.scheduled_at) > Date.now())) {
      content = "Jadwal unggah sudah lewat. Minta usulan baru dengan jadwal mendatang.";
    } else if (approved) {
      await db.query("savepoint post_change");
      try {
        postId = await applyPost(db, userId, proposal);
        content = !postId ? "Post sudah berubah. Minta usulan baru sebelum melanjutkan." :
          proposal.tool === "delete_post" ? "Post berhasil dihapus." :
          "Perubahan Post berhasil disimpan. [Buka Post](/dashboard/posts/" + postId + ")";
      } catch (error) {
        if (error.code !== "23505") throw error;
        await db.query("rollback to savepoint post_change");
        content = "Video ini sudah tertaut ke Post lain. Ajukan tautan baru.";
      }
    }
    await db.query("update public.ai_messages set post_proposal=null where user_id=$1 and conversation_id=$2 and id=$3",
      [userId, conversationId, proposalId]);
    return {
      content, posts_changed: Boolean(postId),
      ...(postId && proposal.tool !== "delete_post" && { indexing_post_id: postId }),
    };
  }
  async function finish(db, lease, content, proposal, changed, commentary = []) {
    const updated = await db.query(
      `update public.ai_messages set content = $5, post_proposal = $6, response_state = $7::jsonb || jsonb_build_object('completed_at',clock_timestamp())
       where user_id = $1 and conversation_id = $2 and request_key = $3 and response_state->>'lease' = $4
         and (response_state->>'expires_at')::timestamptz > clock_timestamp()
       returning id`,
      [...ids, lease, content, proposal, { status: "done", posts_changed: changed, commentary }],
    );
    if (!updated.rowCount) throw new ApiError(409, "AI_RUN_CHANGED", "Giliran AI telah berubah. Muat ulang chat.");
    return { content, posts_changed: changed, commentary, assistant_message_id: updated.rows[0].id };
  }
  return {
    claim(lease) {
      return transaction(async db => {
        const message = (await db.query(
          "select content, created_at::text as created_at from public.ai_messages where user_id=$1 and conversation_id=$2 and id=$3 and role='user'", ids,
        )).rows[0];
        if (!message) throw new ApiError(404, "NOT_FOUND", "Pesan tidak ditemukan.");
        const existing = (await db.query(
          "select content,response_state from public.ai_messages where user_id=$1 and conversation_id=$2 and request_key=$3", ids,
        )).rows[0];
        if (existing?.response_state?.status === "done")
          return { replay: { content: existing.content, posts_changed: existing.response_state.posts_changed, commentary: existing.response_state.commentary ?? [] } };
        const running = await db.query(
          `select 1 from public.ai_messages where user_id=$1 and conversation_id=$2 and response_state->>'status'='running'
           and (response_state->>'expires_at')::timestamptz > now() limit 1`, ids.slice(0, 2),
        );
        if (running.rowCount) throw new ApiError(409, "AI_BUSY", "AI masih memproses pesan sebelumnya. Coba lagi sebentar.");
        const latest = (await db.query(
          "select id from public.ai_messages where user_id=$1 and conversation_id=$2 and role='user' order by created_at desc,id desc limit 1", ids.slice(0, 2),
        )).rows[0];
        if (latest?.id !== messageId) throw new ApiError(409, "AI_STALE_MESSAGE", "Gunakan pesan terbaru untuk melanjutkan.");
        const state = { status: "running", lease };
        await db.query(
          `insert into public.ai_messages (user_id,conversation_id,role,content,request_key,response_state)
           values ($1,$2,'assistant','',$3,$4::jsonb || jsonb_build_object('expires_at',clock_timestamp() + make_interval(secs => $5)))
           on conflict (request_key) do update set response_state=excluded.response_state
           where ai_messages.user_id=$1 and ai_messages.conversation_id=$2`, [...ids, state, RUN_LEASE_SECONDS],
        );
        const history = (await db.query(
          `select id,role,content,post_proposal,response_state from public.ai_messages
           where user_id=$1 and conversation_id=$2 and (created_at,id)<($3::timestamptz,$4::uuid)
             and content <> '' order by created_at desc,id desc limit 20`,
          [userId, conversationId, message.created_at, messageId],
        )).rows.reverse();
        const lastResponse = history.findLast(item => item.role === "assistant");
        const proposalWasShown = Date.parse(lastResponse?.response_state?.completed_at) < Date.parse(message.created_at);
        return { message: message.content, history, proposal: proposalWasShown ? lastResponse?.post_proposal : null, proposalId: lastResponse?.id };
      });
    },
    checkpoint(lease, content) {
      return transaction(async db => {
        const result = await db.query(
          `update public.ai_messages set response_state = response_state || jsonb_build_object('partial_content', $5::text)
           where user_id=$1 and conversation_id=$2 and request_key=$3 and response_state->>'lease'=$4
             and response_state->>'status'='running' and (response_state->>'expires_at')::timestamptz > clock_timestamp()
           returning id`, [...ids, lease, content.slice(0, 10000)],
        );
        return Boolean(result.rowCount);
      });
    },
    stop(lease, waitForFinalization = false) {
      return transaction(async db => {
        const result = await db.query(
          `update public.ai_messages
           set content=coalesce(nullif(response_state->>'partial_content',''),content),
               response_state=jsonb_build_object('status','stopped','stopped_attempt',$4::text,
                 'finalizing',$5::boolean and response_state->>'status'='running')
           where user_id=$1 and conversation_id=$2 and request_key=$3 and response_state->>'lease'=$4
             and response_state->>'status' in ('running','failed')
           returning content, response_state`, [...ids, lease, waitForFinalization],
        );
        if (result.rowCount) {
          const row = result.rows[0];
          return { status: "stopped", content: row.content, ...(row.response_state.finalizing ? { finalizing: true } : {}) };
        }
        const row = (await db.query(
          "select content,response_state from public.ai_messages where user_id=$1 and conversation_id=$2 and request_key=$3",
          ids,
        )).rows[0];
        if (row?.response_state?.status === "done")
          return { status: "done", content: row.content, posts_changed: row.response_state.posts_changed };
        if (row?.response_state?.stopped_attempt === lease)
          return { status: "stopped", content: row.content, ...(row.response_state.finalizing ? { finalizing: true } : {}) };
        return { status: row?.response_state?.status === "running" ? "different_attempt" : "not_running" };
      });
    },
    messagePresentation(messageIds) {
      return transaction(async db => {
        const result = await db.query(
          `select id,request_key,response_state->>'status' as status,response_state->'commentary' as commentary
           from public.ai_messages where user_id=$1 and conversation_id=$2
           and id=any($3::uuid[]) and role='assistant' and request_key is not null`,
          [userId, conversationId, messageIds],
        );
        return Object.fromEntries(result.rows.map(row => [row.id, {
          ...(Array.isArray(row.commentary) && row.commentary.length ? { commentary: row.commentary } : {}),
          ...(["stopped", "failed", "running"].includes(row.status) ? { stopped: true, reply_to: row.request_key } : {}),
        }]));
      });
    },
    renew(lease) {
      return transaction(async db => {
        const updated = await db.query(
          "update public.ai_messages set response_state = response_state || jsonb_build_object('expires_at',clock_timestamp() + make_interval(secs => $5)) " +
          "where user_id=$1 and conversation_id=$2 and request_key=$3 and response_state->>'lease'=$4 " +
          "and (response_state->>'expires_at')::timestamptz > clock_timestamp() returning id",
          [...ids, lease, RUN_LEASE_SECONDS],
        );
        return Boolean(updated.rowCount);
      });
    },
    complete(lease, content, proposal, previousProposalId, commentary) {
      return transaction(async db => {
        if (previousProposalId) await db.query(
          "update public.ai_messages set post_proposal=null where user_id=$1 and conversation_id=$2 and id=$3",
          [userId, conversationId, previousProposalId],
        );
        return finish(db, lease, content, proposal, false, commentary);
      });
    },
    activeProposal(visibleMessageId) {
      return transaction(async db => {
        const { rows } = await db.query(
          "select post_proposal from public.ai_messages where user_id=$1 and conversation_id=$2 and id=$3 and role='assistant'",
          [userId, conversationId, visibleMessageId],
        );
        const proposal = rows[0]?.post_proposal;
        if (!proposal?.tool) return null;
        const fields = Object.fromEntries(Object.entries(proposal.display ?? {}).filter(([name]) => postColumns.has(name)));
        if (Object.hasOwn(fields, "scheduled_at") && proposal.changes && Object.hasOwn(proposal.changes, "scheduled_at")) {
          fields.scheduled_at = proposal.changes.scheduled_at;
        }
        return { messageId: visibleMessageId, kind: proposal.tool, title: proposal.title, fields };
      });
    },
    decideProposal(proposalId, action) {
      return transaction(async db => {
        const params = [userId, conversationId, proposalId];
        const previous = (await db.query(
          "select content,response_state from public.ai_messages where user_id=$1 and conversation_id=$2 and request_key=$3",
          params,
        )).rows[0];
        if (previous?.response_state?.proposal_action === action) {
          return { content: previous.content, posts_changed: previous.response_state.posts_changed };
        }
        const latest = (await db.query(
          `select id,post_proposal from public.ai_messages
           where user_id=$1 and conversation_id=$2 and content <> ''
           order by created_at desc,id desc limit 1`,
          params.slice(0, 2),
        )).rows[0];
        if (previous || latest?.id !== proposalId || !latest.post_proposal) {
          throw new ApiError(409, "AI_PROPOSAL_CLOSED", "Usulan ini sudah berubah atau sudah diproses.");
        }
        const result = await decide(db, latest.post_proposal, proposalId, action === "approve");
        await db.query(
          "insert into public.ai_messages (user_id,conversation_id,role,request_key,content,response_state) values ($1,$2,'assistant',$3,$4,$5)",
          [...params, result.content, { status: "done", proposal_action: action, posts_changed: result.posts_changed }],
        );
        return result;
      });
    },
    resolve(lease, proposal, proposalId, approved) {
      return transaction(async db => {
        const active = await db.query(
          "select 1 from public.ai_messages where user_id=$1 and conversation_id=$2 and id=$3 and post_proposal is not null",
          [userId, conversationId, proposalId],
        );
        const result = active.rowCount ? await decide(db, proposal, proposalId, approved) :
          { content: "Usulan sudah berubah. Minta usulan baru sebelum melanjutkan.", posts_changed: false };
        const finished = await finish(db, lease, result.content, null, result.posts_changed);
        return { ...finished, ...(result.indexing_post_id && { indexing_post_id: result.indexing_post_id }) };
      });
    },
    fail(lease, content = null, stopped = false) {
      return transaction(db => db.query(
        `update public.ai_messages
         set content=coalesce(nullif($5::text,''),nullif(response_state->>'partial_content',''),content),
             response_state=case when $6::boolean or response_state->>'status'='stopped'
               then jsonb_build_object('status','stopped','stopped_attempt',$4::text)
               else (response_state - 'partial_content') || jsonb_build_object('status','failed') end
         where user_id=$1 and conversation_id=$2 and request_key=$3 and (
           (response_state->>'lease'=$4 and response_state->>'status'='running') or
           (response_state->>'stopped_attempt'=$4 and response_state->>'status'='stopped' and response_state->>'finalizing'='true')
         ) returning content, response_state->>'status' as status`,
        [...ids, lease, content?.slice(0, 10000) ?? null, stopped],
      ));
    },
  };
}
