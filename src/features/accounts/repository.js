import { ApiError } from "../../lib/api/errors.js";
const signatures = {
  begin_oauth: ["uuid","uuid","text","text"], consume_oauth: ["uuid","text","text"],
  offer_connection: ["uuid","uuid","text","text","text","timestamptz","jsonb","text[]"],
  read_recovery: ["uuid", "text"], resolve_recovery: ["uuid", "uuid", "text", "boolean"],
  read_connection: ["uuid"], claim_refresh: ["uuid","text","uuid"],
  finish_refresh: ["uuid","text","uuid","timestamptz","jsonb","text[]"],
  fail_refresh: ["uuid","uuid","boolean"], disconnect_encrypted: ["uuid"],
};
export function createAccountRepository(pool) {
  return Object.fromEntries(Object.entries(signatures).map(([name, types]) => [name, async (...args) => {
    try {
      const result = await pool.query("select nobnob_tiktok." + name + "(" +
        types.map((type, i) => "$" + (i + 1) + "::" + type).join(",") + ") as result", args);
      return result.rows[0].result;
    } catch (error) {
      if (error.code === "PT409") {
        if (name === "resolve_recovery") {
          throw new ApiError(409, "TIKTOK_RECOVERY_EXPIRED", "Permintaan pemulihan berakhir atau koneksi berubah. Hubungkan TikTok kembali.");
        }
        if (name === "consume_oauth") throw new ApiError(409, "TIKTOK_STATE_INVALID", "Permintaan koneksi tidak berlaku.");
        throw new ApiError(409, "TIKTOK_CONNECTION_CHANGED", "Koneksi TikTok telah berubah. Hubungkan kembali akun yang sama.");
      }
      if (error.code === "PT422") throw new ApiError(422, "TIKTOK_INVALID_INPUT", "Permintaan koneksi tidak valid.");
      // Never forward SQL text, parameters, database errors or credentials.
      throw new ApiError(503, "TIKTOK_STORAGE_UNAVAILABLE", "Koneksi TikTok belum dapat dimuat. Silakan coba lagi.");
    }
  }]));
}
