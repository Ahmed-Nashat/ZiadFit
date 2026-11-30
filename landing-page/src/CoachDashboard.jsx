import CoachSite from "./CoachSite";
import React, { useEffect, useState } from "react";
import { clearCoachSession, getCoach, isAuthenticationError, logoutCoach } from "./coach-session";
import "./coach-dashboard.css";
import CoachOverview from "./CoachOverview";
import CoachRequests from "./CoachRequests";
import CoachClients from "./CoachClients";
import CoachExercises from "./CoachExercises";
import CoachTrainingPlans from "./CoachTrainingPlans";
import CoachProgress from "./CoachProgress";
import CoachAccount from "./CoachAccount";


export default function CoachDashboard({ page: initialPage = "overview" }) {
  const [page, setPage] = useState(initialPage);
  const [coach, setCoach] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const syncPage = () => {
      const path = window.location.pathname.replace(/\/$/, "");
      if (path === "/admin/dashboard") setPage("overview");
      else if (path === "/admin/requests") setPage("requests");
      else if (path === "/admin/clients") setPage("clients");
      else if (path === "/admin/exercises") setPage("exercises");
      else if (path === "/admin/plans") setPage("plans");
      else if (path === "/admin/progress") setPage("progress");
      else if (path === "/admin/site") setPage("site");
      else if (path === "/admin/account") setPage("account");
      else window.location.reload();
    };
    window.addEventListener("popstate", syncPage);
    return () => window.removeEventListener("popstate", syncPage);
  }, []);

  function navigate(event, nextPage) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (page === nextPage) return;
    const paths = { overview: "/admin/dashboard", requests: "/admin/requests", clients: "/admin/clients", exercises: "/admin/exercises", plans: "/admin/plans", progress: "/admin/progress", account: "/admin/account", site: "/admin/site" };
    window.history.pushState(null, "", paths[nextPage]);
    setPage(nextPage);
    window.scrollTo(0, 0);
  }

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
      <a className="logo coach-logo" href="/admin/dashboard" onClick={(event) => navigate(event, "overview")} dir="ltr" aria-label="ZiadFit"><b>ZIAD<span>FIT</span></b></a>
      <div className="coach-nav-label">لوحة الكوتش</div>
      <nav aria-label="قائمة لوحة الكوتش"><a className={page === "overview" ? "coach-nav-active" : "coach-nav-link"} href="/admin/dashboard" onClick={(event) => navigate(event, "overview")} aria-current={page === "overview" ? "page" : undefined}><span>▦</span> الرئيسية</a><a className={page === "requests" ? "coach-nav-active" : "coach-nav-link"} href="/admin/requests" onClick={(event) => navigate(event, "requests")} aria-current={page === "requests" ? "page" : undefined}><span>01</span> الطلبات</a><a className={["clients", "plans", "progress"].includes(page) ? "coach-nav-active" : "coach-nav-link"} href="/admin/clients" onClick={(event) => navigate(event, "clients")} aria-current={["clients", "plans", "progress"].includes(page) ? "page" : undefined}><span>02</span> العملاء</a><a className={page === "exercises" ? "coach-nav-active" : "coach-nav-link"} href="/admin/exercises" onClick={(event) => navigate(event, "exercises")} aria-current={page === "exercises" ? "page" : undefined}><span>03</span> مكتبة التمارين</a><a className={page === "account" ? "coach-nav-active" : "coach-nav-link"} href="/admin/account" onClick={(event) => navigate(event, "account")} aria-current={page === "account" ? "page" : undefined}><span>04</span> حسابي</a><a className={page === "site" ? "coach-nav-active" : "coach-nav-link"} href="/admin/site" onClick={(event) => navigate(event, "site")} aria-current={page === "site" ? "page" : undefined}><span>05</span> الصفحة الرئيسية</a></nav>
      <button className="coach-logout" type="button" onClick={logout} disabled={loggingOut}>{loggingOut ? "جاري تسجيل الخروج..." : "تسجيل الخروج ←"}</button>
    </aside>
    <main className="coach-main">
      <header className="coach-topbar"><span>لوحة الكوتش / {page === "requests" ? "الطلبات" : page === "clients" ? "العملاء" : page === "exercises" ? "مكتبة التمارين" : page === "plans" ? "الخطط التدريبية" : page === "progress" ? "التقدم والإحصائيات" : page === "account" ? "حسابي" : page === "site" ? "الصفحة الرئيسية" : "نظرة عامة"}</span><div><small>حساب الكوتش</small><strong>{coach.firstName} {coach.lastName}</strong></div></header>
      {page === "overview" && <section className="coach-welcome"><div className="coach-kicker">مساحة الكوتش</div><h1>أهلاً يا كابتن،<br/><em>{coach.firstName}.</em></h1><p>كل اللي تحتاجه لمتابعة عملائك وإدارة رحلتهم هيكون هنا.</p><div className="coach-welcome-line"><span dir="ltr">COACH <bdi>{coach.firstName} {coach.lastName}</bdi></span><span>TRAIN. TRACK. PROGRESS.</span></div></section>}
      {error && <div className="coach-error" role="alert">{error}</div>}
      {page === "requests" ? <CoachRequests /> : page === "clients" ? <CoachClients /> : page === "exercises" ? <CoachExercises /> : page === "plans" ? <CoachTrainingPlans /> : page === "progress" ? <CoachProgress /> : page === "account" ? <CoachAccount profile={coach} onUpdated={setCoach}/> : page === "site" ? <CoachSite /> : <CoachOverview />}
    </main>
  </div>;
}
