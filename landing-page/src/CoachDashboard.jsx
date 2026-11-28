import React, { useEffect, useState } from "react";
import { clearCoachSession, getCoach, isAuthenticationError, logoutCoach } from "./coach-session";
import "./coach-dashboard.css";
import CoachOverview from "./CoachOverview";

const upcoming = [["الطلبات", "01"], ["العملاء", "02"], ["الخطط والتمارين", "03"], ["التقدم والإحصائيات", "04"]];

export default function CoachDashboard() {
  const [coach, setCoach] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    getCoach().then((profile) => { if (active) setCoach(profile); }).catch((err) => {
      if (!active) return;
      if (isAuthenticationError(err)) { clearCoachSession(); window.location.replace("/admin/login"); return; }
      setError("تعذر الاتصال بالخادم. تأكد من الاتصال وحاول مرة أخرى.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  async function logout() {
    setLoggingOut(true); setError("");
    try { await logoutCoach(); window.location.replace("/admin/login"); }
    catch (err) {
      if (isAuthenticationError(err)) { clearCoachSession(); window.location.replace("/admin/login"); return; }
      setError("تعذر تسجيل الخروج. تأكد من الاتصال وحاول مرة أخرى.");
      setLoggingOut(false);
    }
  }

  if (loading) return <main className="coach-loading" dir="rtl" role="status">جاري تحميل لوحة الكوتش...</main>;
  if (!coach) return <main className="coach-loading" dir="rtl"><div role="alert">{error}</div><button className="button" type="button" onClick={() => setAttempt((value) => value + 1)}>حاول مرة أخرى</button></main>;

  return <div className="coach-shell" dir="rtl">
    <aside className="coach-sidebar">
      <a className="logo coach-logo" href="/admin/dashboard" dir="ltr" aria-label="ZiadFit"><b>ZIAD<span>FIT</span></b></a>
      <div className="coach-nav-label">لوحة الكوتش</div>
      <nav aria-label="قائمة لوحة الكوتش"><a className="coach-nav-active" href="/admin/dashboard" aria-current="page"><span>▦</span> الرئيسية</a>{upcoming.map(([label, number]) => <div className="coach-nav-disabled" key={number}><span>{number}</span>{label}<small>قريباً</small></div>)}</nav>
      <button className="coach-logout" type="button" onClick={logout} disabled={loggingOut}>{loggingOut ? "جاري تسجيل الخروج..." : "تسجيل الخروج ←"}</button>
    </aside>
    <main className="coach-main">
      <header className="coach-topbar"><span>لوحة الكوتش / نظرة عامة</span><div><small>حساب الكوتش</small><strong>{coach.firstName} {coach.lastName}</strong></div></header>
      <section className="coach-welcome"><div className="coach-kicker">مساحة الكوتش</div><h1>أهلاً يا كابتن،<br/><em>{coach.firstName}.</em></h1><p>كل اللي تحتاجه لمتابعة عملائك وإدارة رحلتهم هيكون هنا.</p><div className="coach-welcome-line"><span dir="ltr">COACH <bdi>{coach.firstName} {coach.lastName}</bdi></span><span>TRAIN. TRACK. PROGRESS.</span></div></section>
      {error && <div className="coach-error" role="alert">{error}</div>}
      <CoachOverview />
    </main>
  </div>;
}
