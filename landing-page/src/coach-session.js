const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "/api");
const accessKey = "ziadfit.admin.accessToken";
const refreshKey = "ziadfit.admin.refreshToken";
let refreshing;

class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(result.message || "تعذر إكمال الطلب. حاول مرة أخرى.", response.status);
  return result.data;
}

function saveTokens(tokens) {
  if (!tokens?.accessToken || !tokens?.refreshToken) throw new Error("تعذر إكمال تسجيل الدخول.");
  sessionStorage.setItem(accessKey, tokens.accessToken);
  sessionStorage.setItem(refreshKey, tokens.refreshToken);
}

export function clearCoachSession() {
  sessionStorage.removeItem(accessKey);
  sessionStorage.removeItem(refreshKey);
}

export function isAuthenticationError(error) { return error instanceof ApiError && (error.status === 401 || error.status === 403); }

export async function loginCoach(email, password) {
  const tokens = await request("/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  if (!tokens?.accessToken || !tokens?.refreshToken) throw new Error("تعذر إكمال تسجيل الدخول.");
  const profile = await request("/auth/me", { headers: { Authorization: `Bearer ${tokens.accessToken}` } });
  if (profile?.role !== 1) throw new Error("هذه الصفحة مخصصة لحسابات الكوتش فقط.");
  saveTokens(tokens);
}

async function refresh() {
  const token = sessionStorage.getItem(refreshKey);
  if (!token) throw new ApiError("انتهت الجلسة. سجّل دخولك مرة أخرى.", 401);
  if (!refreshing) refreshing = request("/auth/refresh-token", { method: "POST", headers: { Authorization: `Bearer ${token}` } }).then((tokens) => { saveTokens(tokens); return tokens.accessToken; }).finally(() => { refreshing = undefined; });
  return refreshing;
}

export async function coachRequest(path, options = {}) {
  let token = sessionStorage.getItem(accessKey);
  if (!token) throw new ApiError("سجّل دخولك للمتابعة.", 401);
  const call = (accessToken) => request(path, { ...options, headers: { ...options.headers, Authorization: `Bearer ${accessToken}` } });
  try { return await call(token); }
  catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const current = sessionStorage.getItem(accessKey);
    if (current && current !== token) return call(current);
    token = await refresh();
    return call(token);
  }
}

export async function getCoach() {
  const profile = await coachRequest("/auth/me");
  if (profile?.role !== 1) throw new ApiError("هذه الصفحة مخصصة لحسابات الكوتش فقط.", 403);
  return profile;
}

export async function logoutCoach() {
  await coachRequest("/auth/logout", { method: "POST" });
  clearCoachSession();
}
