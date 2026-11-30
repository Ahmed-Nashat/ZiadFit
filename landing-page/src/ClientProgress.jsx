import React, { useEffect, useState } from "react";
import { clearClientSession, clientRequest, isClientAuthError } from "./client-session";
import WorkbookProgress from "./WorkbookProgress";
import ImportedHistory from "./ImportedHistory";
import { compareExerciseSessions } from "./exercise-comparison";
import "./client-progress.css";

const date = (value) => value ? new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(value)) : "—";
const historyDate = (value) => value ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Africa/Cairo" }).format(new Date(value)) : "—";
function failure(error, setError) {
  if (isClientAuthError(error)) { clearClientSession(); window.location.replace("/login"); }
  else setError("تعذر تحميل البيانات. تأكد من الاتصال وحاول مرة أخرى.");
}

function WorkoutHistoryEntry({ workout }) {
  const [open, setOpen] = useState(false);
  const totalSets = workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  return <div className="client-history-entry">
    <button type="button" className="client-history-toggle" aria-expanded={open} aria-controls={`workout-history-${workout._id}`} onClick={() => setOpen((value) => !value)}>
      <span className="history-title"><span className="history-status">حصة مكتملة</span><strong dir="auto">{workout.dayName}</strong><span className="history-meta">{workout.exercises.length} تمارين <span aria-hidden="true">·</span> {totalSets} مجموعات</span></span>
      <span className="history-header-end"><time dateTime={workout.finishedAt || undefined}>{historyDate(workout.finishedAt)}</time><span className="history-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></span>
    </button>
    <div id={`workout-history-${workout._id}`} className={`client-history-content${open ? " is-open" : ""}`} inert={!open}>
      <div><div className="history-exercise-grid">{workout.exercises.map((exercise, index) => <section className="client-history-exercise" key={`${exercise.exerciseName}-${index}`} aria-label={exercise.exerciseName}><div className="history-exercise-head"><span className="history-exercise-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><strong dir="auto">{exercise.exerciseName}</strong></div><div className="history-sets"><div className="history-set-labels" aria-hidden="true"><span>المجموعة</span><span>التكرارات</span><span>الوزن</span></div>{exercise.sets.map((set) => <div className="history-set" key={set.setNumber}><span><span className="history-sr-only">المجموعة </span><bdi>{set.setNumber}</bdi></span><span><bdi>{set.reps}</bdi><span className="history-sr-only"> تكرار</span></span><span><bdi>{set.weightKg == null ? "—" : set.weightKg}</bdi> <small>{set.weightKg == null ? "غير مسجل" : "كجم"}</small></span></div>)}</div>{!exercise.sets.length && <p>لا توجد مجموعات مسجلة.</p>}</section>)}</div></div>
    </div>
  </div>;
}

export default function ClientProgress({ plan, workoutRevision, activeTab }) {
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [progress, setProgress] = useState(null);
  const [progressError, setProgressError] = useState("");
  const [retry, setRetry] = useState(0);
  const names = [...new Set((plan?.days || []).flatMap((day) => day.exercises.map((exercise) => exercise.exerciseName)).filter(Boolean))];
  const comparison = progress ? compareExerciseSessions(progress.sessions) : null;

  useEffect(() => {
    let live = true; setError(""); setHistory(null);
    Promise.all([clientRequest("/progress/me/summary"), clientRequest(`/workouts/history?page=${page}&limit=5`)])
      .then(([nextSummary, nextHistory]) => { if (live) { setSummary(nextSummary); setHistory(nextHistory); } })
      .catch((err) => { if (live) failure(err, setError); });
    return () => { live = false; };
  }, [page, retry, workoutRevision]);

  async function showExercise(name) {
    setSelected(name); setProgress(null); setProgressError("");
    try { setProgress(await clientRequest(`/progress/me/exercises?${new URLSearchParams({ exerciseName: name })}`)); }
    catch (err) { failure(err, setProgressError); }
  }

  return <>
    <section role="tabpanel" id="client-panel-progress" aria-labelledby="client-tab-progress" hidden={activeTab !== "progress"} className="client-account-card client-progress"><span className="client-account-kicker">تقدمك</span><h2>نشاطك التدريبي</h2>
      {error ? <><p role="alert">{error}</p><button className="client-account-refresh" onClick={() => setRetry((n) => n + 1)}>حاول مرة أخرى</button></> : !summary ? <p role="status">جاري تحميل تقدمك...</p> : <><div className="client-progress-stats"><div><strong>{summary.completedWorkouts}</strong><span>حصة مكتملة</span></div><div><strong>{summary.completedExercises}</strong><span>تمرين مكتمل</span></div><div><strong>{summary.completedSets}</strong><span>مجموعة مسجلة</span></div><div><strong>{summary.workoutPeriods.thisWeek}</strong><span>الأسبوع الحالي</span></div><div><strong>{summary.workoutPeriods.lastWeek}</strong><span>الأسبوع الماضي</span></div><div><strong>{summary.workoutPeriods.thisMonth}</strong><span>الشهر الحالي</span></div><div><strong>{summary.workoutPeriods.lastMonth}</strong><span>الشهر الماضي</span></div></div><p>تُحسب الحصص المكتملة فقط. يبدأ الأسبوع يوم الاثنين بتوقيت القاهرة.</p></>}
      <WorkbookProgress load={clientRequest} path="/progress/me/workbook" revision={workoutRevision}/>
      <h3>تقدم تمرين</h3><label className="client-progress-search">ابحث باسم التمرين<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="اكتب اسم التمرين"/></label>
      {search.trim() && <div className="client-progress-results">{names.filter((name) => name.toLowerCase().includes(search.trim().toLowerCase())).map((name) => <button key={name} type="button" onClick={() => showExercise(name)} dir="auto">{name}</button>)}<button type="button" onClick={() => showExercise(search.trim())}>البحث عن «{search.trim()}»</button></div>}
      {selected && <div className="client-progress-detail"><h4 dir="auto">{selected}</h4>{progressError ? <p role="alert">{progressError}</p> : !progress ? <p role="status">جاري التحميل...</p> : !progress.sessions.length ? <p>لا توجد حصص مكتملة مسجلة لهذا التمرين.</p> : <>{comparison ? <p>تغير الوزن بين آخر حصتين: <strong dir="ltr">{comparison.percent > 0 ? "+" : ""}{comparison.percent}%</strong> ({comparison.previous} ← {comparison.current} كجم عند {comparison.reps} تكرار).</p> : <p>لا توجد مجموعتان قابلتان للمقارنة بين آخر حصتين بنفس عدد التكرارات ووزن سابق أكبر من صفر.</p>}{progress.sessions.slice().reverse().map((session, index) => <div key={`${session.finishedAt}-${index}`}><strong>{session.imported ? `مستورد · الأسبوع ${session.weekNumber} · التاريخ غير مسجل` : date(session.finishedAt)} · {session.dayName}</strong><p>{session.sets.map((set) => `${set.reps ?? set.repsText ?? "غير مسجل"} تكرار / ${set.weightKg == null ? set.weightText || "غير مسجل" : `${set.weightKg} كجم`}`).join("، ")}</p></div>)}</>}</div>}
    </section>
    <section role="tabpanel" id="client-panel-history" aria-labelledby="client-tab-history" hidden={activeTab !== "history"} className="client-account-card client-progress"><span className="client-account-kicker">سجلك</span><h2>الحصص المكتملة</h2>{error ? <p role="alert">{error}</p> : !history ? <p role="status">جاري تحميل السجل...</p> : !history.data.length ? <p>لا توجد حصص مكتملة بعد.</p> : <><div className="client-history">{history.data.map((workout) => <WorkoutHistoryEntry key={workout._id} workout={workout}/>)}</div><div className="client-progress-pagination"><button type="button" disabled={!history.meta.hasPreviousPage} onClick={() => setPage((n) => n - 1)}>السابق</button><span>صفحة {page} من {history.meta.totalPages}</span><button type="button" disabled={!history.meta.hasNextPage} onClick={() => setPage((n) => n + 1)}>التالي</button></div></>}<ImportedHistory load={clientRequest} path="/workouts/imported-history" revision={workoutRevision}/></section>
  </>;
}
