let inMemoryAccessToken = null;
const RAW_API_URL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const API_BASE = RAW_API_URL ? RAW_API_URL.endsWith("/api/v1") ? RAW_API_URL : `${RAW_API_URL}/api/v1` : "/api/v1";
function setAccessToken(token) {
  inMemoryAccessToken = token;
}
function getAccessToken() {
  return inMemoryAccessToken;
}
class ApiError extends Error {
  status;
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
async function request(path, options = {}) {
  const headers = {
    "X-Requested-With": "IMOVIES-Client",
    ...options.headers || {}
  };
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include"
    });
  } catch {
    throw new ApiError("Server unavailable. Please check your connection and try again.", 503);
  }
  let payload = {};
  try {
    payload = await res.json();
  } catch {
  }
  if (!res.ok || payload.success === false) {
    const fallbackMsg = res.status >= 502 && res.status <= 504 ? "Server unavailable. Please try again in a moment." : `Request failed (${res.status})`;
    throw new ApiError(payload.message || fallbackMsg, res.status);
  }
  return payload.data;
}
const api = {
  get: (path) => request(path, { method: "GET" }),
  post: (path, body) => request(path, { method: "POST", body: body ? JSON.stringify(body) : void 0 }),
  patch: (path, body) => request(path, { method: "PATCH", body: body ? JSON.stringify(body) : void 0 }),
  del: (path) => request(path, { method: "DELETE" }),
  download: async (path, filename) => {
    const headers = { "X-Requested-With": "IMOVIES-Client" };
    if (inMemoryAccessToken) headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    const res = await fetch(`${API_BASE}${path}`, { headers, credentials: "include" });
    if (!res.ok) throw new ApiError("Download failed.", res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
};
export {
  API_BASE,
  ApiError,
  api,
  getAccessToken,
  setAccessToken
};
