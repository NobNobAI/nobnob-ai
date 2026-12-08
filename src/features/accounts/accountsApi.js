export async function accountsRequest(path = "", { signal, method = "GET", body } = {}) {
  let response;
  try { response = await fetch("/api/accounts/tiktok" + path, {
    method, signal, credentials: "same-origin", cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  }); }
  catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Koneksi belum dapat dimuat. Periksa koneksi internet Anda.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || !("data" in result)) {
    const error = new Error(result?.error?.message || "Koneksi TikTok belum dapat dimuat.");
    error.code = result?.error?.code; error.status = response.status; throw error;
  }
  return result;
}
