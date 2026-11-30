import React, { useEffect, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-requests.css";
import "./coach-clients.css";
import "./coach-progress.css";

const num = (value) => value == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
const date = (value) => { if (!value) return "—"; const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }).format(parsed); };
const expired = (err) => { if (!isAuthenticationError(err)) return false; clearCoachSession(); window.location.replace("/admin/login"); return true; };
function returnToClient(event) { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); window.history.pushState(null, "", event.currentTarget.href); window.dispatchEvent(new PopStateEvent("popstate")); window.scrollTo(0, 0); }

function ExerciseProgress({ clientId }) {
  const [input, setInput] = useState("");
  const [options, setOptions] = useState([]);
  const [optionError, setOptionError] = useState("");
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState("");
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [average, setAverage] = useState(null);
  const [averageLoading, setAverageLoading] = useState(true);
  const [averageError, setAverageError] = useState(false);
  const [averageRetry, setAverageRetry] = useState(0);
  useEffect(() => {
    let active = true; setAverageLoading(true); setAverageError(false);
    coachRequest(`/progress/clients/${clientId}/exercise-summary`).then((data) => { if (active) setAverage(data); }).catch((err) => { if (active && !expired(err)) setAverageError(true); }).finally(() => { if (active) setAverageLoading(false); });
    return () => { active = false; };
  }, [clientId, averageRetry]);
  useEffect(() => {
    let active = true;
    if (!input.trim()) { setOptions([]); setOptionError(""); setSearching(false); return; }
    setSearching(true); setOptions([]); setOptionError("");
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ name: input.trim(), limit: "20", page: "1" });
      Promise.all([coachRequest(`/exercises?${query}&status=active`), coachRequest(`/exercises?${query}&status=archived`)]).then(([current, archived]) => {
        if (!active) return;
        const seen = new Set();
        setOptions([...current.data, ...archived.data].filter((item) => { const key = item.name.trim().toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; }));
      }).catch((err) => { if (active && !expired(err)) setOptionError("تعذر البحث عن التمارين."); }).finally(() => { if (active) setSearching(false); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [input]);
  useEffect(() => {
    let active = true;
    if (!selected) return;
    setLoading(true); setProgress(null); setError("");
    const query = new URLSearchParams({ exerciseName: selected });
    coachRequest(`/progress/clients/${clientId}/exercises?${query}`).then((data) => { if (active) setProgress(data); }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل تقدم التمرين."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [clientId, selected, retry]);
  const sessions = progress?.sessions || [];
  const latest = sessions.at(-1), previous = sessions.at(-2);
  const sameUndatedWeek = latest?.imported && previous?.imported && latest.weekNumber === previous.weekNumber;
  const uncertainOrder = previous?.imported && !latest?.imported && (!latest?.recordedAt || !previous.importedAt || new Date(latest.recordedAt) < new Date(previous.importedAt));
  const diff = !sameUndatedWeek && !uncertainOrder && latest?.bestWeightKg != null && previous?.bestWeightKg != null ? Math.round((latest.bestWeightKg - previous.bestWeightKg) * 100) / 100 : null;
  return <section className="client-panel"><span className="overview-eyebrow">أداء التمارين</span><h3>تقدم التمارين</h3><div className="progress-average"><span>متوسط تغيّر الوزن المرفوع</span>{averageLoading ? <p className="client-muted" role="status">جاري حساب المتوسط...</p> : averageError ? <p className="client-muted" role="alert">تعذر حساب المتوسط. <button className="request-inline-button" type="button" onClick={() => setAverageRetry((value) => value + 1)}>حاول مرة أخرى</button></p> : average?.comparableExercises ? <><strong dir="ltr">{average.averageChangePercent > 0 ? "+" : ""}{num(average.averageChangePercent)}%</strong><small>بناءً على {num(average.comparableExercises)} تمارين</small></> : <p className="client-muted">سجّل جلستين بأوزان مستخدمة لحساب التقدم.</p>}<p className="client-muted">مقارنة أعلى وزن مرفوع في آخر جلستين لكل تمرين؛ لا تشمل التكرارات.</p></div><label className="progress-search"><span>ابحث باسم التمرين</span><input value={input} onChange={(event) => setInput(event.target.value)} maxLength={120} placeholder="اكتب اسم التمرين"/></label>{searching && <p className="client-muted" role="status">جاري البحث...</p>}{optionError && <p className="client-muted" role="alert">{optionError}</p>}{input.trim() && !searching && !optionError && <div className="progress-results">{options.length ? <>{options.map((exercise) => <button type="button" key={exercise._id} onClick={() => { setSelected(exercise.name); setInput(""); setOptions([]); }}><strong dir="auto">{exercise.name}</strong><small>{exercise.isArchived ? "مؤرشف" : exercise.muscleGroup}</small></button>)}<p>تظهر أحدث النتائج المطابقة؛ اكتب اسماً أدق لتضييق البحث.</p></> : <p>لا توجد تمارين مطابقة.</p>}</div>}
    {selected && <div className="progress-exercise"><div className="progress-exercise-head"><h4 dir="auto">{selected}</h4>{diff != null && <span>{diff > 0 ? "+" : ""}{num(diff)} كجم عن الجلسة السابقة</span>}</div>{loading && <p className="client-muted" role="status">جاري تحميل التقدم...</p>}{error && <p className="client-muted" role="alert">{error} <button type="button" className="request-inline-button" onClick={() => setRetry((value) => value + 1)}>حاول مرة أخرى</button></p>}{progress && (sessions.length ? <><p className="client-muted">أعلى وزن مسجل في كل جلسة، بما في ذلك السجل المستورد غير المؤرخ. يعرض آخر 12 جلسة.</p><ol className="progress-session-list">{sessions.map((session, index) => <li key={`${session.finishedAt}-${index}`}><div><strong dir="auto">{session.dayName}</strong><small>{session.imported ? `مستورد · الأسبوع ${session.weekNumber} · التاريخ غير مسجل` : date(session.finishedAt)}</small></div><div><span>أعلى وزن: <b>{session.bestWeightKg == null ? "غير مسجل" : `${num(session.bestWeightKg)} كجم`}</b></span><span>التكرارات: <b>{num(session.totalReps)}</b></span></div><details><summary>عرض المجموعات</summary><ul>{session.sets.map((set, setIndex) => <li key={setIndex}>مجموعة {num(set.setNumber)}: {set.reps ?? set.repsText ?? "غير مسجل"} تكرار، {set.weightKg != null ? `${num(set.weightKg)} كجم` : set.weightText || "الوزن غير مسجل"}</li>)}</ul></details></li>)}</ol></> : <p className="client-muted">لا توجد جلسات مكتملة مسجلة لهذا التمرين.</p>)}</div>}
  </section>;
}

function ClientProgress({ client, onBack }) {
  return <div className="progress-client"><div className="progress-client-head"><div><span className="overview-eyebrow">تقدم العميل</span><h2>{client.firstName} {client.lastName}</h2></div><a className="request-secondary" href={`/admin/clients?client=${encodeURIComponent(client._id)}`} onClick={returnToClient}>العودة لملف العميل</a></div>
    <ExerciseProgress key={client._id} clientId={client._id}/>
  </div>;
}

export default function CoachProgress() {
  const [directClientId, setDirectClientId] = useState(() => new URLSearchParams(window.location.search).get("client"));
  const [directLoading, setDirectLoading] = useState(!!directClientId);
  const [directError, setDirectError] = useState(false);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [clients, setClients] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!directClientId) return;
    let active = true; setDirectLoading(true); setDirectError(false);
    coachRequest(`/user/clients/${encodeURIComponent(directClientId)}`).then((client) => { if (active) setSelected(client); }).catch((err) => { if (active && !expired(err)) setDirectError(true); }).finally(() => { if (active) setDirectLoading(false); });
    return () => { active = false; };
  }, [directClientId, retry]);
  useEffect(() => { const timer = setTimeout(() => { setSearch(input.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [input]);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    const query = new URLSearchParams({ page: String(page), limit: "10", ...(search ? { search } : {}) });
    coachRequest(`/user/clients?${query}`).then((data) => { if (active) setClients(data); }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل العملاء."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, page, retry]);
  return <section className="progress-page" aria-labelledby="progress-title"><div className="requests-heading"><div><span className="overview-eyebrow">متابعة العملاء</span><h1 id="progress-title">التقدم والإحصائيات</h1><p>اختار عميلاً لمراجعة تقدمه في التمارين.</p></div></div>{directLoading ? <p className="client-muted" role="status">جاري تحميل العميل...</p> : directError ? <p className="coach-error" role="alert">تعذر تحميل العميل. <button type="button" className="request-inline-button" onClick={() => setRetry((value) => value + 1)}>حاول مرة أخرى</button></p> : !selected ? <><label className="client-search"><span>البحث عن عميل</span><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="ابحث بالاسم أو البريد الإلكتروني" maxLength={100}/></label>{error && <p className="coach-error" role="alert">{error} <button type="button" className="request-inline-button" onClick={() => setRetry((value) => value + 1)}>حاول مرة أخرى</button></p>}<div className="progress-client-list">{loading ? <p className="overview-empty" role="status">جاري تحميل العملاء...</p> : !error && clients && <>{clients.data.length ? clients.data.map((client) => <button className="request-item" type="button" key={client._id} onClick={() => setSelected(client)}><span><strong>{client.firstName} {client.lastName}</strong><small dir="ltr">{client.email}</small></span><span className="request-status">عرض التقدم</span></button>) : <p className="overview-empty">لا يوجد عملاء مطابقون.</p>}<div className="request-pagination"><button type="button" disabled={!clients.meta.hasPreviousPage} onClick={() => setPage(page - 1)}>السابق</button><span>{page} / {clients.meta.totalPages}</span><button type="button" disabled={!clients.meta.hasNextPage} onClick={() => setPage(page + 1)}>التالي</button></div></>}</div></> : <ClientProgress key={selected._id} client={selected} onBack={() => { window.history.replaceState(null, "", "/admin/progress"); setDirectClientId(null); setSelected(null); }}/>}</section>;
}
