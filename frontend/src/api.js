const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
let csrfToken = "";

export class ApiError extends Error {
  constructor(status, payload) {
    super(typeof payload?.detail === "string" ? payload.detail : "اطلاعات واردشده را بررسی کنید.");
    this.status = status;
    this.fields = payload;
  }
}

export async function api(path, { method = "GET", data, download = false } = {}) {
  const headers = { Accept: download ? "*/*" : "application/json" };
  if (data !== undefined) headers["Content-Type"] = "application/json";
  if (!["GET", "HEAD"].includes(method)) headers["X-CSRFToken"] = csrfToken;
  let response;
  try {
    response = await fetch(base + path, {
      method, headers, credentials: "include", cache: "no-store",
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new Error("اتصال به دوره گرد برقرار نشد. دوباره تلاش کنید.");
  }

  if (response.ok && download) return response.blob();
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event("session-expired"));
    if (response.status === 429) throw new Error("تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.");
    if (response.status >= 500 && !payload) throw new Error("سرویس در دسترس نیست. دوباره تلاش کنید.");
    throw new ApiError(response.status, payload);
  }
  if (!payload) throw new Error("پاسخ سرور قابل خواندن نیست.");
  if (payload.csrfToken) csrfToken = payload.csrfToken;
  return payload;
}

export async function downloadReport(report) {
  const path = report.result_id
    ? `/maps/${report.saved_map_id}/results/${report.result_id}/excel/`
    : `/reports/${report.id}/excel/`;
  const blob = await api(path, { download: true });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "dooregard-routes.xlsx";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
