const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "/api");
const accessKey = "ziadfit.accessToken", refreshKey = "ziadfit.refreshToken";
let refreshing;
class ClientApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new ClientApiError(result.message || "تعذر إكمال الطلب.", response.status);
  return result.data;
}
export function clearClientSession() { sessionStorage.removeItem(accessKey); sessionStorage.removeItem(refreshKey); }
export function isClientAuthError(error) { return error instanceof ClientApiError && error.status === 401; }
export async function clientRequest(path, options = {}) {
  const token = sessionStorage.getItem(accessKey);
  if (!token) throw new ClientApiError("سجّل دخولك للمتابعة.", 401);
  const call = (value) => request(path, { ...options, headers: { ...options.headers, Authorization: `Bearer ${value}` } });
  try { return await call(token); }
  catch (error) {
    if (!isClientAuthError(error)) throw error;
    const current = sessionStorage.getItem(accessKey);
    if (current && current !== token) return call(current);
    const refreshToken = sessionStorage.getItem(refreshKey);
    if (!refreshToken) throw error;
    if (!refreshing) refreshing = request("/auth/refresh-token", { method: "POST", headers: { Authorization: `Bearer ${refreshToken}` } }).then((tokens) => {
      if (!tokens?.accessToken || !tokens?.refreshToken) throw new ClientApiError("انتهت الجلسة.", 401);
      sessionStorage.setItem(accessKey, tokens.accessToken); sessionStorage.setItem(refreshKey, tokens.refreshToken); return tokens.accessToken;
    }).finally(() => { refreshing = undefined; });
    return call(await refreshing);
  }
}
