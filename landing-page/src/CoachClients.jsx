import React, { useEffect, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-requests.css";
import "./coach-clients.css";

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
  return <details className="client-workout-details"><summary>عرض التمارين والمجموعات</summary>{exercises.map((exercise, index) => <div key={`${exercise.exerciseName}-${index}`}><strong>{exercise.exerciseName}</strong>{exercise.sets?.length ? <ul>{exercise.sets.map((set, setIndex) => <li key={`${set.setNumber}-${setIndex}`}>مجموعة {fmtNumber(set.setNumber)}: {fmtNumber(set.reps)} تكرار{set.weightKg != null ? `، ${fmtNumber(set.weightKg)} كجم` : ""}</li>)}</ul> : <p>لا توجد مجموعات مسجلة.</p>}</div>)}</details>;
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
    <section className="client-panel"><Resource resource={profile}>{(client) => <><span className="overview-eyebrow">ملف العميل</span><h2>{client.firstName} {client.lastName}</h2><div className="client-profile-grid"><div><span>البريد الإلكتروني</span><strong dir="ltr">{client.email}</strong></div><div><span>رقم الهاتف</span>{client.phoneNumber ? <div className="client-phone"><a dir="ltr" href={`tel:${client.phoneNumber}`}>{client.phoneNumber}</a>{/^\+[1-9]\d{7,14}$/.test(client.phoneNumber) && <a href={`https://wa.me/${client.phoneNumber.slice(1)}`} target="_blank" rel="noopener noreferrer">واتساب ↗</a>}</div> : <strong>غير متاح</strong>}</div><div><span>تاريخ الميلاد</span><strong>{fmtDate(client.DOB)}</strong></div><div><span>حالة الحساب</span><strong>{client.accountStatus === 1 ? "موقوف" : "نشط"}</strong></div></div></>}</Resource></section>
    <div className="client-panels"><section className="client-panel"><span className="overview-eyebrow">الاشتراك</span><h3>حالة الاشتراك</h3><Resource resource={subscription}>{(sub) => <div className="client-subscription"><strong>{({ active: "نشط", expired: "منتهي", none: "لا يوجد اشتراك" })[sub.status] || "غير متاح"}</strong>{sub.startAt && <p>يبدأ: {fmtDate(sub.startAt)}</p>}{sub.endAt && <p>ينتهي: {fmtDate(sub.endAt)}</p>}</div>}</Resource></section>
      <section className="client-panel"><span className="overview-eyebrow">ملخص التقدم</span><h3>نشاط العميل</h3><Resource resource={summary}>{(data) => <div className="client-summary"><div><strong>{fmtNumber(data.completedWorkouts)}</strong><span>تمرين مكتمل</span></div><div><strong>{fmtNumber(data.latestWeightKg)}</strong><span>آخر وزن (كجم)</span></div><div><strong>{fmtNumber(data.checkInCount)}</strong><span>تحديث وزن</span></div></div>}</Resource></section></div>
    <div className="client-panels"><section className="client-panel"><span className="overview-eyebrow">المتابعة</span><h3>تحديثات الوزن</h3><Resource resource={checkins}>{(data) => <>{data.data.length ? <ul className="client-records">{data.data.map((entry) => <li key={entry._id}><div><strong>{fmtNumber(entry.weightKg)} كجم</strong><small>{fmtDate(entry.createdAt)}</small>{entry.note && <p dir="auto">{entry.note}</p>}</div></li>)}</ul> : <p className="client-muted">لا توجد تحديثات وزن بعد.</p>}<Pager meta={data.meta} page={checkPage} onChange={setCheckPage}/></>}</Resource></section>
      <section className="client-panel"><span className="overview-eyebrow">التمارين</span><h3>سجل التمارين المكتملة</h3><Resource resource={workouts}>{(data) => <>{data.data.length ? <ul className="client-records">{data.data.map((workout) => <li key={workout._id}><div><strong>{workout.dayName}</strong><small>{fmtDate(workout.finishedAt)}</small><WorkoutExercises exercises={workout.exercises}/></div></li>)}</ul> : <p className="client-muted">لا توجد تمارين مكتملة بعد.</p>}<Pager meta={data.meta} page={workoutPage} onChange={setWorkoutPage}/></>}</Resource></section></div>
  </div>;
}

export default function CoachClients() {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => { const timer = setTimeout(() => { setSearch(input.trim()); setPage(1); setSelectedId(null); }, 300); return () => clearTimeout(timer); }, [input]);
  const query = new URLSearchParams({ page: String(page), limit: "10", ...(search ? { search } : {}) });
  const clients = useResource(`/user/clients?${query}`);
  return <section className="clients-page" aria-labelledby="clients-title"><div className="requests-heading"><div><span className="overview-eyebrow">إدارة العملاء</span><h1 id="clients-title">عملاؤك</h1><p>ابحث عن عميل وراجع اشتراكه وتقدمه.</p></div></div>
    <label className="client-search"><span>البحث عن عميل</span><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="ابحث بالاسم أو البريد الإلكتروني" maxLength={100}/></label>
    <Resource resource={clients}>{(result) => <div className="clients-layout"><div className="request-list" aria-label="قائمة العملاء">{result.data.length ? result.data.map((client) => <button type="button" className={`request-item ${selectedId === client._id ? "selected" : ""}`} key={client._id} onClick={() => setSelectedId(client._id)} aria-pressed={selectedId === client._id}><span><strong>{client.firstName} {client.lastName}</strong><small dir="ltr">{client.email}</small></span><span className="request-status">{client.accountStatus === 1 ? "موقوف" : "نشط"}</span></button>) : <p className="overview-empty">لا يوجد عملاء مطابقون.</p>}<Pager meta={result.meta} page={page} onChange={(next) => { setSelectedId(null); setPage(next); }}/></div>{selectedId ? <ClientDetail key={selectedId} clientId={selectedId}/> : <div className="request-details request-placeholder"><h2>اختر عميلاً</h2><p>هتلاقي معلوماته وتقدمه هنا.</p></div>}</div>}</Resource>
  </section>;
}
