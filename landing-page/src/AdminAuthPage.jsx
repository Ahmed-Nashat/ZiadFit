import React, { useState } from "react";
import "./auth.css";

const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "");
const coachRole = 1;

async function api(path, options) {
  const response = await fetch(`${apiBase}/auth/${path}`, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "تعذر إكمال الطلب. حاول مرة أخرى.");
  return result.data;
}

export default function AdminAuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [coach, setCoach] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const tokens = await api("login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!tokens?.accessToken || !tokens?.refreshToken) throw new Error("تعذر تسجيل الدخول. حاول مرة أخرى.");
      const profile = await api("me", { headers: { Authorization: `Bearer ${tokens.accessToken}` } });
      if (profile?.role !== coachRole) throw new Error("هذه الصفحة مخصصة لحسابات الكوتش فقط.");
      sessionStorage.setItem("ziadfit.admin.accessToken", tokens.accessToken);
      sessionStorage.setItem("ziadfit.admin.refreshToken", tokens.refreshToken);
      setPassword("");
      setCoach(profile);
    } catch (err) {
      setError(err instanceof TypeError ? "تعذر الاتصال بالخادم. حاول مرة أخرى." : err.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell" dir="rtl">
    <header className="auth-header"><a className="logo" href="/" dir="ltr"><span>COACH</span><b>ZI<span>AD</span></b></a><a className="auth-back" href="/">العودة للرئيسية ←</a></header>
    <div className="auth-layout">
      <section className="auth-intro"><div className="auth-kicker">ZIADFIT / COACH PORTAL</div><h1>كل عملائك.<br/><em>في مكان واحد.</em></h1><p>تابع طلبات الاشتراك وتقدّم عملائك وخططهم من حساب الكوتش الخاص بك.</p><div className="auth-intro-line"><span>COACH / PORTAL</span><strong>COACH SMART.<br/>TRACK PROGRESS.</strong></div></section>
      <section className="auth-card" aria-labelledby="admin-auth-title">
        <div className="auth-card-top"><span>ZIADFIT / COACH ACCESS</span></div>
        {coach ? <div className="auth-success" role="status"><h2 id="admin-auth-title">أهلاً يا {coach.firstName}.</h2><p>تم تسجيل دخولك بحساب الكوتش بنجاح. لوحة الكوتش قيد التجهيز.</p><a className="button full" href="/">العودة للرئيسية ←</a></div> : <>
          <h2 id="admin-auth-title">تسجيل دخول الكوتش.</h2><p className="auth-sub">سجّل دخولك ببيانات حساب الكوتش للمتابعة.</p>
          {error && <div className="auth-alert error" role="alert">{error}</div>}
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-field"><span>البريد الإلكتروني</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required dir="ltr" placeholder="name@example.com" autoComplete="username"/></label>
            <label className="auth-field"><span>كلمة المرور</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required dir="ltr" autoComplete="current-password"/></label>
            <button className="button full auth-submit" type="submit" disabled={busy}>{busy ? "جاري تسجيل الدخول..." : "تسجيل الدخول"} <span>←</span></button>
          </form>
          <div className="auth-switch"><a href="/login">تسجيل دخول العملاء</a></div>
        </>}
      </section>
    </div><footer className="auth-footer"><span>© COACH ZIAD</span><span>COACH PORTAL</span></footer>
  </main>;
}
