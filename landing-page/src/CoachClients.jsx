import React, { useEffect, useRef, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-requests.css";
import "./coach-clients.css";
import "./client-progress.css";
import WorkbookProgress from "./WorkbookProgress";
import ImportedHistory from "./ImportedHistory";

const fmtDate = (value) => { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("ar-EG-u-nu-latn", { year: "numeric", month: "short", day: "numeric" }).format(date); };
const fmtNumber = (value) => value == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
const goToLogin = (error) => { if (!isAuthenticationError(error)) return false; clearCoachSession(); window.location.replace("/admin/login"); return true; };

function useResource(path) {
  const [state, setState] = useState({ loading: true, data: null, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState({ loading: true, data: null, error: false });
    coachRequest(path).then((data) => { if (active) setState({ loading: false, data, error: false }); }).catch((error) => { if (active && !goToLogin(error)) setState({ loading: false, data: null, error: true }); });
    return () => { active = false; };
  }, [path, attempt]);
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}

function Resource({ resource, children }) {
  if (resource.loading) return <p className="client-muted" role="status">جاري التحميل...</p>;
  if (resource.error) return <p className="client-muted" role="alert">تعذر تحميل البيانات. <button className="request-inline-button" type="button" onClick={resource.retry}>حاول مرة أخرى</button></p>;
  return children(resource.data);
}

function Pager({ meta, page, onChange }) {
  if (!meta || meta.totalPages <= 1) return null;
  return <div className="request-pagination"><button type="button" disabled={!meta.hasPreviousPage} onClick={() => onChange(page - 1)}>السابق</button><span>{page} / {meta.totalPages}</span><button type="button" disabled={!meta.hasNextPage} onClick={() => onChange(page + 1)}>التالي</button></div>;
}

function WorkoutExercises({ exercises }) {
  if (!exercises?.length) return <p>لا توجد تمارين مسجلة.</p>;
  return <details className="coach-workout-details"><summary>عرض التمارين والمجموعات</summary><div className="coach-workout-exercises">{exercises.map((exercise, index) => <div className="coach-workout-exercise" key={`${exercise.exerciseName}-${index}`}><strong dir="auto">{exercise.exerciseName}</strong>{exercise.sets?.length ? <div className="coach-set-list">{exercise.sets.map((set, setIndex) => <div key={`${set.setNumber}-${setIndex}`}><span>مجموعة {fmtNumber(set.setNumber)}</span><strong><bdi>{fmtNumber(set.reps)}</bdi> تكرار <i>·</i> <bdi>{set.weightKg != null ? `${fmtNumber(set.weightKg)} كجم` : "—"}</bdi></strong></div>)}</div> : <p>لا توجد مجموعات مسجلة.</p>}</div>)}</div></details>;
}

function ClientDetail({ clientId }) {
  const [checkPage, setCheckPage] = useState(1);
  const [workoutPage, setWorkoutPage] = useState(1);
  const profile = useResource(`/user/clients/${clientId}`);
  const subscription = useResource(`/subscription/clients/${clientId}`);
  const summary = useResource(`/progress/clients/${clientId}/summary`);
  const checkins = useResource(`/progress/clients/${clientId}/check-ins?page=${checkPage}&limit=5`);
  const workouts = useResource(`/workouts/clients/${clientId}/history?page=${workoutPage}&limit=5`);
  return <div className="client-detail">
    <div className="client-shortcuts"><a className="request-secondary" href={`/admin/plans?client=${encodeURIComponent(clientId)}`} onClick={navigateToClient}>الخطة التدريبية ←</a><a className="request-secondary" href={`/admin/progress?client=${encodeURIComponent(clientId)}`} onClick={navigateToClient}>تقدم التمارين ←</a></div>
    <section className="client-panel"><Resource resource={profile}>{(client) => <><span className="overview-eyebrow">ملف العميل</span><h2>{client.firstName} {client.lastName}</h2><div className="client-profile-grid"><div><span>البريد الإلكتروني</span><strong dir="ltr">{client.email}</strong></div><div><span>رقم الهاتف</span>{client.phoneNumber ? <div className="client-phone"><a dir="ltr" href={`tel:${client.phoneNumber}`}>{client.phoneNumber}</a>{/^\+[1-9]\d{7,14}$/.test(client.phoneNumber) && <a href={`https://wa.me/${client.phoneNumber.slice(1)}`} target="_blank" rel="noopener noreferrer">واتساب ↗</a>}</div> : <strong>غير متاح</strong>}</div><div><span>تاريخ الميلاد</span><strong>{fmtDate(client.DOB)}</strong></div><div><span>حالة الحساب</span><strong>{client.accountStatus === 1 ? "موقوف" : "نشط"}</strong></div></div></>}</Resource></section>
    <div className="client-panels"><section className="client-panel"><span className="overview-eyebrow">الاشتراك</span><h3>حالة الاشتراك</h3><Resource resource={subscription}>{(sub) => <div className="client-subscription"><strong>{({ active: "نشط", expired: "منتهي", none: "لا يوجد اشتراك" })[sub.status] || "غير متاح"}</strong>{sub.startAt && <p>يبدأ: {fmtDate(sub.startAt)}</p>}{sub.endAt && <p>ينتهي: {fmtDate(sub.endAt)}</p>}</div>}</Resource></section>
      <section className="client-panel"><span className="overview-eyebrow">ملخص التقدم</span><h3>نشاط العميل</h3><Resource resource={summary}>{(data) => <div className="client-summary"><div><strong>{fmtNumber(data.completedWorkouts)}</strong><span>حصص مكتملة</span></div><div><strong>{fmtNumber(data.completedExercises)}</strong><span>تمارين مسجلة</span></div><div><strong>{fmtNumber(data.latestWeightKg)}</strong><span>آخر وزن (كجم)</span></div><div><strong>{fmtNumber(data.checkInCount)}</strong><span>تحديث وزن</span></div></div>}</Resource></section></div>
    <section className="client-panel"><span className="overview-eyebrow">نشاط التدريب</span><h3>الحصص المكتملة</h3><Resource resource={summary}>{(data) => <><div className="client-periods"><div><strong>{fmtNumber(data.workoutPeriods?.lastWeek)}</strong><span>الأسبوع الماضي</span></div><div><strong>{fmtNumber(data.workoutPeriods?.thisMonth)}</strong><span>هذا الشهر</span></div><div><strong>{fmtNumber(data.workoutPeriods?.lastMonth)}</strong><span>الشهر الماضي</span></div></div><p className="client-period-note">الأسبوع من الاثنين إلى الأحد، بتوقيت القاهرة.</p></>}</Resource></section>
    <section className="client-panel"><WorkbookProgress load={coachRequest} path={`/progress/clients/${clientId}/workbook`}/></section>
    <ImportedHistory load={coachRequest} path={`/workouts/clients/${clientId}/imported-history`}/>
    <div className="client-panels"><section className="client-panel"><span className="overview-eyebrow">المتابعة</span><h3>تحديثات الوزن</h3><Resource resource={checkins}>{(data) => <>{data.data.length ? <ul className="client-records">{data.data.map((entry) => <li className="coach-history-card" key={entry._id}><div className="coach-history-head"><div><span className="coach-history-label">الوزن</span><strong>{fmtNumber(entry.weightKg)} <small>كجم</small></strong></div><time>{fmtDate(entry.createdAt)}</time></div>{entry.bodyFatPercent != null && <div className="coach-history-metric"><span>نسبة الدهون</span><strong><bdi>{fmtNumber(entry.bodyFatPercent)}</bdi>%</strong></div>}{entry.note && <div className="coach-history-note"><span>ملاحظة</span><p dir="auto">{entry.note}</p></div>}</li>)}</ul> : <p className="client-muted">لا توجد تحديثات وزن بعد.</p>}<Pager meta={data.meta} page={checkPage} onChange={setCheckPage}/></>}</Resource></section>
      <section className="client-panel"><span className="overview-eyebrow">التمارين</span><h3>سجل التمارين المكتملة</h3><Resource resource={workouts}>{(data) => <>{data.data.length ? <ul className="client-records">{data.data.map((workout) => <li className="coach-history-card" key={workout._id}><div className="coach-history-head"><div><span className="coach-history-label">حصة مكتملة</span><strong dir="auto">{workout.dayName}</strong></div><time>{fmtDate(workout.finishedAt)}</time></div><WorkoutExercises exercises={workout.exercises}/></li>)}</ul> : <p className="client-muted">لا توجد تمارين مكتملة بعد.</p>}<Pager meta={data.meta} page={workoutPage} onChange={setWorkoutPage}/></>}</Resource></section></div>
  </div>;
}

function navigateToClient(event) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.pushState(null, "", event.currentTarget.href);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}

export default function CoachClients() {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [accountStatus, setAccountStatus] = useState("");
  const [subscriptionStatus, setSubscriptionStatus] = useState("");
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get("client"));
  const initialSearch = useRef(true);
  useEffect(() => { if (initialSearch.current) { initialSearch.current = false; return; } const timer = setTimeout(() => { setSearch(input.trim()); setPage(1); setSelectedId(null); }, 300); return () => clearTimeout(timer); }, [input]);
  const query = new URLSearchParams({ page: String(page), limit: "10", ...(search ? { search } : {}), ...(accountStatus ? { accountStatus } : {}), ...(subscriptionStatus ? { subscriptionStatus } : {}) });
  const clients = useResource(`/user/clients?${query}`);
  return <section className="clients-page" aria-labelledby="clients-title"><div className="requests-heading"><div><span className="overview-eyebrow">إدارة العملاء</span><h1 id="clients-title">عملاؤك</h1><p>ابحث عن عميل وراجع اشتراكه وتقدمه.</p></div></div>
    <label className="client-search"><span>البحث عن عميل</span><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="ابحث بالاسم أو البريد الإلكتروني" maxLength={100}/></label>
    <div className="client-filter-groups"><div><span>حالة الحساب</span><div className="request-filters" role="group" aria-label="حالة الحساب">{[["", "الكل"], ["0", "نشط"], ["1", "موقوف"]].map(([value, label]) => <button key={value} type="button" className={accountStatus === value ? "selected" : ""} aria-pressed={accountStatus === value} onClick={() => { setAccountStatus(value); setPage(1); setSelectedId(null); }}>{label}</button>)}</div></div><div><span>حالة الاشتراك</span><div className="request-filters" role="group" aria-label="حالة الاشتراك">{[["", "الكل"], ["active", "نشط"], ["expired", "منتهي"], ["none", "بدون اشتراك"]].map(([value, label]) => <button key={value} type="button" className={subscriptionStatus === value ? "selected" : ""} aria-pressed={subscriptionStatus === value} onClick={() => { setSubscriptionStatus(value); setPage(1); setSelectedId(null); }}>{label}</button>)}</div></div></div>
    <Resource resource={clients}>{(result) => <div className="clients-layout"><div className="request-list" aria-label="قائمة العملاء">{result.data.length ? result.data.map((client) => <button type="button" className={`request-item ${selectedId === client._id ? "selected" : ""}`} key={client._id} onClick={() => setSelectedId(client._id)} aria-pressed={selectedId === client._id}><span><strong>{client.firstName} {client.lastName}</strong><small dir="ltr">{client.email}</small></span><span className="request-status">{client.accountStatus === 1 ? "موقوف" : "نشط"}</span></button>) : <p className="overview-empty">لا يوجد عملاء مطابقون.</p>}<Pager meta={result.meta} page={page} onChange={(next) => { setSelectedId(null); setPage(next); }}/></div>{selectedId ? <ClientDetail key={selectedId} clientId={selectedId}/> : <div className="request-details request-placeholder"><h2>اختر عميلاً</h2><p>هتلاقي معلوماته وتقدمه هنا.</p></div>}</div>}</Resource>
  </section>;
}
