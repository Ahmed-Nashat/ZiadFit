import React, { useEffect, useState } from "react";
import { clearClientSession, clientRequest, isClientAuthError } from "./client-session";
import "./client-workout.css";
import { workoutSetRows } from "./workout-set-rows";

function handleAuth(error) { if (!isClientAuthError(error)) return false; clearClientSession(); window.location.replace("/login"); return true; }
const message = (error) => error instanceof TypeError ? "تعذر الاتصال بالخادم. حاول مرة أخرى." : error.message || "تعذر إكمال الطلب.";

export function WorkoutExercise({ exercise, onSaved, busy, setBusy, setError }) {
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [previous, setPrevious] = useState(undefined);
  const [previousError, setPreviousError] = useState(false);
  const [previousAttempt, setPreviousAttempt] = useState(0);
  const [confirmExtra, setConfirmExtra] = useState(null);
  const missingWeight = exercise.sets.find((set) => set.setNumber <= exercise.targetSets && (set.weightKg == null || !Number.isFinite(set.weightKg) || set.weightKg < 0));
  const next = missingWeight?.setNumber ?? Array.from({ length: exercise.targetSets }, (_, index) => index + 1).find((number) => !exercise.sets.some((set) => set.setNumber === number));

  useEffect(() => {
    let active = true;
    setPrevious(undefined); setPreviousError(false);
    const query = new URLSearchParams({ exerciseName: exercise.exerciseName });
    clientRequest(`/workouts/previous-performance?${query}`)
      .then((data) => { if (active) setPrevious(data.previous); })
      .catch((error) => { if (active && !handleAuth(error)) setPreviousError(true); });
    return () => { active = false; };
  }, [exercise.exerciseName, previousAttempt]);

  async function submit(event) {
    event.preventDefault(); setError("");
    const repCount = missingWeight ? missingWeight.reps : Number(reps), weightCount = Number(weight);
    if (next == null || !Number.isInteger(repCount) || repCount < 1 || repCount > 1000 || weight.trim() === "" || !Number.isFinite(weightCount) || weightCount < 0 || weightCount > 2000) { setError("أدخل عدد التكرارات والوزن لكل مجموعة."); return; }
    setBusy(true);
    try {
      const workout = await clientRequest("/workouts/active/sets", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ exerciseName: exercise.exerciseName, setNumber: next, reps: repCount, weightKg: weightCount }) });
      onSaved(workout); setReps(""); setWeight("");
    } catch (error) { if (!handleAuth(error)) setError(message(error)); }
    finally { setBusy(false); }
  }

  async function removeExtra(setNumber) {
    setBusy(true); setError("");
    try { const workout = await clientRequest("/workouts/active/sets", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ exerciseName: exercise.exerciseName, setNumber }) }); onSaved(workout); setConfirmExtra(null); }
    catch (error) { if (!handleAuth(error)) setError(message(error)); }
    finally { setBusy(false); }
  }

  return <section className="workout-exercise"><div className="workout-exercise-heading"><div><h3 dir="auto">{exercise.exerciseName}</h3><p>المطلوب: {exercise.targetSets} مجموعات × {exercise.repsGuidance || exercise.targetReps} تكرار</p></div></div>
    {exercise.rir && <p className="workout-note">RIR: {exercise.rir}</p>}{exercise.warmupSets && <p className="workout-note">التسخين: {exercise.warmupSets}</p>}{exercise.restGuidance && <p className="workout-note">الراحة: {exercise.restGuidance}</p>}{exercise.notes && <p className="workout-note" dir="auto">{exercise.notes}</p>}
    {previousError ? <p className="workout-previous" role="alert">تعذر تحميل الأداء السابق. <button type="button" className="client-account-refresh" onClick={() => setPreviousAttempt((attempt) => attempt + 1)}>حاول مرة أخرى</button></p> : previous === undefined ? <p className="workout-previous" role="status">جاري تحميل الأداء السابق...</p> : <p className="workout-previous">{previous ? (previous.imported ? `أحدث أسبوع مسجل في الملف: ${previous.weekNumber}. ترتيب الأيام حسب الملف؛ تواريخ الحصص غير مسجلة.` : "الأداء السابق من آخر حصة مكتملة لهذا التمرين.") : "لا توجد حصة سابقة مسجلة لهذا التمرين."}</p>}
    <div className="workout-sets">{workoutSetRows(exercise.targetSets, exercise.sets, previous?.sets).map(({ number, current: set, previous: prior }) => {
      return <div key={number}><span>مجموعة {number}{number > exercise.targetSets ? " (إضافية)" : ""}</span><span className="workout-set-values">{previous !== undefined && !previousError && <small>السابق: {prior ? `${prior.reps ?? prior.repsText ?? "غير مسجل"} تكرار · ${prior.weightKg != null ? `${prior.weightKg} كجم` : prior.weightText || "الوزن غير مسجل"}` : "لا يوجد سجل"}</small>}<strong>الحالي: {set ? `${set.reps} تكرار · ${set.weightKg != null ? `${set.weightKg} كجم` : "أضف الوزن"}` : "لم تسجل بعد"}</strong></span>{set && number > exercise.targetSets && (confirmExtra === number ? <span><button type="button" className="workout-button secondary" disabled={busy} onClick={() => removeExtra(number)}>تأكيد الحذف</button> <button type="button" className="workout-button secondary" disabled={busy} onClick={() => setConfirmExtra(null)}>إلغاء</button></span> : <button type="button" className="workout-button secondary" disabled={busy} onClick={() => setConfirmExtra(number)}>حذف الإضافية</button>)}</div>;
    })}</div>
    {next != null ? <form className="workout-set-form" onSubmit={submit}><label><span>تكرارات المجموعة {next}</span><input type="number" dir="ltr" min="1" max="1000" step="1" value={missingWeight ? missingWeight.reps : reps} onChange={(event) => setReps(event.target.value)} required readOnly={!!missingWeight} disabled={busy}/></label><label><span>الوزن بالكيلوجرام (اكتب 0 إذا بدون وزن)</span><input type="number" dir="ltr" min="0" max="2000" step="any" value={weight} onChange={(event) => setWeight(event.target.value)} required disabled={busy}/></label><button type="submit" className="workout-button" disabled={busy}>{busy ? "جاري الحفظ..." : missingWeight ? "حفظ الوزن" : "حفظ المجموعة +"}</button></form> : <p className="workout-note">تم تسجيل المجموعات المطلوبة لهذا التمرين.</p>}
  </section>;
}

export default function ClientWorkout({ plan, weekNumber = 1, subscription, subscriptionError, onRetry, onComplete }) {
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmFinish, setConfirmFinish] = useState(false);
  const canTrain = subscription?.status === "active";
  const allComplete = !!active?.exercises?.length && active.exercises.every((exercise) => exercise.sets.length === exercise.targetSets && Array.from({ length: exercise.targetSets }, (_, index) => index + 1).every((number) => exercise.sets.some((set) => set.setNumber === number && typeof set.weightKg === "number" && Number.isFinite(set.weightKg) && set.weightKg >= 0)));

  useEffect(() => {
    if (!canTrain) { setLoading(false); setActive(null); return; }
    let current = true; setLoading(true); setError("");
    clientRequest("/workouts/active").then((data) => { if (current) setActive(data); }).catch((err) => { if (!current || handleAuth(err)) return; if (err.status === 404) setActive(null); else setError(message(err)); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [canTrain, retry]);

  async function start(dayName) {
    setBusy(true); setError(""); setNotice("");
    try { const workout = await clientRequest("/workouts/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dayName, weekNumber }) }); setActive(workout); }
    catch (err) { if (!handleAuth(err)) { setError(message(err)); if (err.status === 409) setRetry((value) => value + 1); } }
    finally { setBusy(false); }
  }
  function saved(workout) {
    if (workout.status === "completed") { setActive(null); setNotice("تم إكمال الحصة وحفظها في سجلك."); onComplete(); }
    else setActive(workout);
  }
  async function finish() {
    if (!allComplete) { setError("أكمل كل المجموعات المطلوبة وأدخل الوزن قبل إنهاء الحصة."); return; }
    setBusy(true); setError("");
    try { await clientRequest(`/workouts/${encodeURIComponent(active._id)}/finish`, { method: "PATCH" }); setActive(null); setConfirmFinish(false); setNotice("تم إنهاء الحصة وحفظها في سجلك."); onComplete(); }
    catch (err) { if (!handleAuth(err)) setError(message(err)); }
    finally { setBusy(false); }
  }

  return <section className="client-account-card client-workout"><span className="client-account-kicker">تدريبك</span><h2>حصتك التدريبية</h2>
    {subscriptionError ? <><p role="alert">تعذر التأكد من حالة الاشتراك.</p><button className="client-account-refresh" type="button" onClick={onRetry}>حاول مرة أخرى</button></> : !canTrain ? <p>يجب أن يكون اشتراكك نشطاً لبدء حصة جديدة. تواصل مع الكوتش لتجديده.</p> : loading ? <p role="status">جاري تحميل حصتك...</p> : <>
      {error && <div className="client-account-error" role="alert">{error} <button type="button" className="client-account-refresh" onClick={() => setRetry((value) => value + 1)}>تحديث</button></div>}{notice && <p className="workout-notice" role="status">{notice}</p>}
      {active ? <><div className="workout-active-heading"><div><span>حصة جارية</span><h3 dir="auto">{active.dayName}</h3></div></div>{!allComplete && <p className="workout-note">أكمل كل المجموعات المطلوبة وأدخل الوزن قبل إنهاء الحصة.</p>}{active.exercises.map((exercise, index) => <WorkoutExercise key={`${active._id}-${index}`} exercise={exercise} onSaved={saved} busy={busy} setBusy={setBusy} setError={setError}/>)}{confirmFinish ? <div className="workout-finish"><p>إنهاء الحصة وحفظ المجموعات المسجلة؟</p><button type="button" className="button" onClick={finish} disabled={busy || !allComplete}>تأكيد الإنهاء</button><button type="button" className="workout-button secondary" onClick={() => setConfirmFinish(false)} disabled={busy}>إلغاء</button></div> : <button type="button" className="button" onClick={() => setConfirmFinish(true)} disabled={busy || !allComplete}>إنهاء الحصة</button>}</> : !error && <>{plan?.days?.length ? <div className="workout-days">{plan.days.map((day) => <div key={day.name}><div><strong dir="auto">{day.name}</strong><span>{day.exercises.length} تمارين</span></div><button type="button" className="workout-button" onClick={() => start(day.name)} disabled={busy || !day.exercises.length}>ابدأ الحصة ←</button></div>)}</div> : <p>هتقدر تبدأ حصة لما الكوتش يضيف أيام لخطتك.</p>}</>}
    </>}
  </section>;
}
