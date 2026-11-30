import React, { useState } from "react";
import "./auth.css";
import { loginCoach } from "./coach-session";

export default function AdminAuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await loginCoach(email, password);
      setPassword("");
      window.location.assign("/admin/dashboard");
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
        <>
          <h2 id="admin-auth-title">تسجيل دخول الكوتش.</h2><p className="auth-sub">سجّل دخولك ببيانات حساب الكوتش للمتابعة.</p>
          {new URLSearchParams(window.location.search).get("passwordChanged") === "1" && <div className="auth-alert" role="status">تم تغيير كلمة المرور. سجّل دخولك بكلمة المرور الجديدة.</div>}
          {error && <div className="auth-alert error" role="alert">{error}</div>}
          <form className="auth-form" onSubmit={submit}>
            <label className="auth-field"><span>البريد الإلكتروني</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required dir="ltr" placeholder="name@example.com" autoComplete="username"/></label>
            <div className="auth-field"><label htmlFor="coach-password">كلمة المرور</label><div className="auth-password"><input id="coach-password" type={passwordVisible ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} required dir="ltr" autoComplete="current-password"/><button type="button" onClick={() => setPasswordVisible(!passwordVisible)} aria-label={passwordVisible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={passwordVisible}>{passwordVisible ? "إخفاء" : "إظهار"}</button></div></div>
            <button className="button full auth-submit" type="submit" disabled={busy}>{busy ? "جاري تسجيل الدخول..." : "تسجيل الدخول"} <span>←</span></button>
          </form>
          <div className="auth-switch"><a href="/login">تسجيل دخول العملاء</a></div>
        </>
      </section>
    </div><footer className="auth-footer"><span>© COACH ZIAD</span><span>COACH PORTAL</span></footer>
  </main>;
}
