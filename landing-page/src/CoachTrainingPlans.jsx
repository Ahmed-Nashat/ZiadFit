import React, { useEffect, useRef, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-requests.css";
import "./coach-clients.css";
import "./coach-plans.css";

const expired = (error) => { if (!isAuthenticationError(error)) return false; clearCoachSession(); window.location.replace("/admin/login"); return true; };
const norm = (value) => value.trim().toLowerCase();
function returnToClient(event) { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); window.history.pushState(null, "", event.currentTarget.href); window.dispatchEvent(new PopStateEvent("popstate")); window.scrollTo(0, 0); }

function ExerciseSearch({ onSelect, label = "ابحث عن تمرين لإضافته" }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    if (!query.trim()) { setResults([]); setMeta(null); setLoading(false); setError(""); return; }
    setLoading(true); setError(""); setResults([]); setMeta(null);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ name: query.trim(), page: String(page), limit: "8" });
      coachRequest(`/exercises/search?${params}`).then((data) => { if (active) { setResults(data.data); setMeta(data.meta); } }).catch((err) => { if (active && !expired(err)) setError("تعذر البحث عن التمارين."); }).finally(() => { if (active) setLoading(false); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query, page]);
  return <div className="plan-exercise-search"><label><span>{label}</span><input value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} maxLength={120} placeholder="اكتب اسم التمرين"/></label>{loading && <p role="status">جاري البحث...</p>}{error && <p role="alert">{error}</p>}{query.trim() && !loading && !error && <div className="plan-exercise-results">{results.length ? results.map((item) => <button type="button" key={item._id} onClick={() => { onSelect(item); setQuery(""); setPage(1); }}><strong dir="auto">{item.name}</strong><small dir="auto">{item.muscleGroup}</small><span>اختيار +</span></button>) : <p>لا توجد تمارين مطابقة.</p>}{meta && meta.totalPages > 1 && <div className="request-pagination"><button type="button" disabled={!meta.hasPreviousPage} onClick={() => setPage(page - 1)}>السابق</button><span>{page} / {meta.totalPages}</span><button type="button" disabled={!meta.hasNextPage} onClick={() => setPage(page + 1)}>التالي</button></div>}</div>}</div>;
}

function PlanEditor({ client, plan, onSaved, onCancel }) {
  const editorRef = useRef(null);
  const dayNameRef = useRef(null);
  const [title, setTitle] = useState(plan?.title || "");
  const [week, setWeek] = useState(1);
  const [muscleTargets, setMuscleTargets] = useState(() => plan?.muscleTargets || {});
  const muscleGroups = [...new Set((plan?.days || []).flatMap((day) => day.exercises.map((item) => item.exerciseDetails?.muscleGroup)).filter(Boolean))];
  const [goals, setGoals] = useState(() => Array.from({ length: 4 }, (_, i) => plan?.weekGoals?.[i] || ""));
  const weekDays = (plan?.days || []).filter((day) => (day.weekNumber || 1) === week);
  const [dayName, setDayName] = useState("");
  const [exercises, setExercises] = useState([]);
  const [originalDay, setOriginalDay] = useState(null);
  const [replacing, setReplacing] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const update = (index, patch) => setExercises((items) => items.map((item, i) => i === index ? { ...item, ...patch } : item));
  const editDay = (day) => { setDayName(day.name); setOriginalDay(day.name); setExercises(day.exercises.map((exercise) => ({ exerciseName: exercise.exerciseName || "", sets: exercise.sets, reps: exercise.reps, repsGuidance: exercise.repsGuidance || "", rir: exercise.rir || "", warmupSets: exercise.warmupSets || "", restGuidance: exercise.restGuidance || "", notes: exercise.notes || "", unavailable: !exercise.exerciseName || !!exercise.exerciseDetails?.isArchived }))); setReplacing(null); setError(""); setMessage(""); setConfirm(null); requestAnimationFrame(() => { editorRef.current?.scrollIntoView({ block: "start" }); dayNameRef.current?.focus({ preventScroll: true }); }); };
  const newDay = () => { setDayName(""); setOriginalDay(null); setExercises([]); setReplacing(null); setError(""); setMessage(""); setConfirm(null); };
  function submit(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (!title.trim() || !dayName.trim() || !exercises.length) { setError("أدخل اسم الخطة واليوم وأضف تمريناً واحداً على الأقل."); return; }
    if (exercises.some((item) => !item.exerciseName || item.unavailable || !Number.isInteger(Number(item.sets)) || Number(item.sets) < 1 || Number(item.sets) > 100 || !Number.isInteger(Number(item.reps)) || Number(item.reps) < 1 || Number(item.reps) > 1000)) { setError("راجع التمارين والأرقام، واحذف أي تمرين مؤرشف أو غير متاح قبل الحفظ."); return; }
    const existingDay = weekDays.find((day) => norm(day.name) === norm(dayName));
    if (originalDay && existingDay && norm(existingDay.name) !== norm(originalDay)) { setError("يوجد يوم آخر بهذا الاسم. اختار اسماً مختلفاً."); return; }
    if (existingDay && !originalDay) { setConfirm({ action: "save", day: existingDay.name }); return; }
    void save();
  }
  async function save() {
    if (confirm?.action === "save" && norm(confirm.day) !== norm(dayName)) { setConfirm(null); setError("تغير اسم اليوم. راجع البيانات قبل الحفظ."); return; }
    setBusy(true); setError("");
    try {
      const data = await coachRequest("/training-plans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: client._id, title: title.trim(), weekGoals: goals, muscleTargets: Object.fromEntries(Object.entries(muscleTargets).filter(([, value]) => value !== "").map(([key, value]) => [key, Number(value)])), ...(originalDay ? { previousDayName: originalDay } : {}), days: [{ name: dayName.trim(), weekNumber: week, exercises: exercises.map((item) => ({ exerciseName: item.exerciseName, sets: Number(item.sets), reps: Number(item.reps), ...Object.fromEntries(["repsGuidance", "rir", "warmupSets", "restGuidance"].filter((key) => item[key]?.trim()).map((key) => [key, item[key].trim()])), ...(item.notes.trim() ? { notes: item.notes.trim() } : {}) })) }] }) });
      onSaved(data); setOriginalDay(dayName.trim()); setConfirm(null); setMessage("تم حفظ اليوم في الخطة.");
    } catch (err) { if (!expired(err)) setError(err instanceof TypeError ? "تعذر الاتصال بالخادم. تأكد من تشغيله وحاول مرة أخرى." : err.message || "تعذر حفظ الخطة. حاول مرة أخرى."); }
    finally { setBusy(false); }
  }
  async function deleteDay(day) {
    setBusy(true); setError(""); setMessage("");
    try { const updated = await coachRequest(`/training-plans/${client._id}/days/${encodeURIComponent(day)}?week=${week}`, { method: "DELETE" }); onSaved(updated); if (originalDay && norm(originalDay) === norm(day)) newDay(); setConfirm(null); setMessage("تم حذف اليوم من الخطة."); }
    catch (err) { if (!expired(err)) setError(err instanceof TypeError ? "تعذر الاتصال بالخادم. تأكد من تشغيله وحاول مرة أخرى." : err.message || "تعذر حذف اليوم."); }
    finally { setBusy(false); }
  }
  async function startCycle() {
    setBusy(true); setError(""); setMessage("");
    try {
      const updated = await coachRequest(`/training-plans/clients/${client._id}/cycles`, { method: "POST" });
      onSaved(updated); setConfirm(null); newDay(); setMessage("بدأت دورة جديدة. تم حفظ الدورة السابقة ونسخ الخطة الحالية.");
    } catch (err) { if (!expired(err)) setError("تعذر بدء الدورة. تأكد من إنهاء أي حصة جارية ثم حاول مرة أخرى."); }
    finally { setBusy(false); }
  }
  return <div className="plan-editor"><div className="plan-editor-heading"><div><span className="overview-eyebrow">الخطة التدريبية</span><h2>{client.firstName} {client.lastName}</h2></div><a className="request-secondary" href={`/admin/clients?client=${encodeURIComponent(client._id)}`} onClick={returnToClient}>العودة لملف العميل</a></div>
    {error && <div className="coach-error" role="alert">{error}</div>}{message && <div className="request-success" role="status">{message}</div>}
    <label className="plan-week-select">الأسبوع <select value={week} onChange={(event) => { setWeek(Number(event.target.value)); newDay(); }}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>الأسبوع {n}</option>)}</select></label>
    {client.accountStatus === 1 && <><p className="plan-warning">الحساب موقوف. لا يمكن تغيير الخطة حتى يعود الحساب نشطاً.</p><div className="plan-readonly"><h3>{plan?.title || "الخطة التدريبية"}</h3>{weekDays.length ? weekDays.map((day) => <div key={day.name}><strong dir="auto">{day.name}</strong>{day.exercises.map((item, index) => <p key={index} dir="auto">{item.exerciseName || "تمرين غير متاح"} — {item.sets} × {item.reps}</p>)}</div>) : <p>لا توجد أيام في الخطة بعد.</p>}</div></>}
    <fieldset className="plan-controls" disabled={client.accountStatus === 1}>
    {plan && <div className="plan-confirm"><h3>الدورة التدريبية</h3><p>ابدأ دورة جديدة عندما تنتهي الأسابيع الأربعة. ستبقى الخطة الحالية قابلة للتعديل وتُحفظ نتائج الدورة السابقة.</p>{confirm?.action === "cycle" ? <><p>تأكيد بدء دورة جديدة ونسخ الخطة الحالية؟ احفظ أي تغييرات على اليوم أولاً.</p><button className="button" type="button" disabled={busy} onClick={startCycle}>تأكيد بدء الدورة</button><button className="request-secondary" type="button" disabled={busy} onClick={() => setConfirm(null)}>إلغاء</button></> : <button className="request-secondary" type="button" disabled={busy} onClick={() => setConfirm({ action: "cycle" })}>بدء دورة جديدة</button>}</div>}
    <div className="plan-days"><div><h3>أيام الخطة</h3><button className="request-secondary" type="button" onClick={newDay} disabled={busy}>يوم جديد +</button></div>{weekDays.length ? weekDays.map((day) => <div className="plan-day" key={day.name}><button type="button" onClick={() => editDay(day)} disabled={busy}><strong dir="auto">{day.name}</strong><small>{day.exercises.length} تمارين</small></button><button className="plan-edit" type="button" onClick={() => editDay(day)} disabled={busy}>تعديل</button><button className="plan-delete" type="button" onClick={() => setConfirm({ action: "delete", day: day.name })} disabled={busy}>حذف</button></div>) : <p>لا توجد أيام في الخطة بعد.</p>}</div>
    {confirm?.action === "delete" && <div className="plan-confirm" role="group" aria-label="تأكيد حذف اليوم"><p>حذف يوم <bdi>{confirm.day}</bdi> من الخطة؟</p><button className="request-secondary" type="button" disabled={busy} onClick={() => deleteDay(confirm.day)}>تأكيد الحذف</button><button className="request-secondary" type="button" disabled={busy} onClick={() => setConfirm(null)}>إلغاء</button></div>}
    <form className="plan-form" onSubmit={submit} ref={editorRef}><h3>{originalDay ? "تعديل اليوم" : "إضافة يوم"}</h3><p>أضف تمارين، أو استبدل التمارين الموجودة وأزلها، أو عدّل المجموعات والتكرارات. حفظ اليوم لا يغيّر بقية الأيام.</p><label><span>اسم الخطة</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required/></label>{muscleGroups.length > 0 && <div><h4>هدف المجموعات الأسبوعي لكل عضلة</h4>{muscleGroups.map((muscle) => <label key={muscle}><span dir="auto">{muscle}</span><input type="number" min="0" max="1000" step="1" value={muscleTargets[muscle] ?? ""} onChange={(event) => setMuscleTargets((current) => ({ ...current, [muscle]: event.target.value }))}/></label>)}</div>}<label><span>هدف الأسبوع</span><input value={goals[week - 1]} maxLength={500} onChange={(event) => setGoals((current) => current.map((goal, i) => i === week - 1 ? event.target.value : goal))}/></label><label><span>اسم اليوم</span><input ref={dayNameRef} value={dayName} onChange={(event) => setDayName(event.target.value)} maxLength={80} required placeholder="مثال: يوم الصدر"/></label><ExerciseSearch onSelect={(item) => { if (exercises.length >= 50) { setError("الحد الأقصى 50 تمريناً في اليوم."); return; } setExercises((current) => [...current, { exerciseName: item.name, sets: 3, reps: 10, notes: "" }]); setError(""); }}/>
      <div className="plan-exercises">{exercises.map((item, index) => <div className="plan-exercise" key={index}><div className="plan-exercise-top"><strong dir="auto">{item.exerciseName || "تمرين غير متاح"}</strong><div><button className="plan-edit" type="button" onClick={() => setReplacing(replacing === index ? null : index)}>{replacing === index ? "إلغاء الاستبدال" : "استبدال"}</button><button type="button" onClick={() => { setReplacing(null); setExercises((items) => items.filter((_, i) => i !== index)); }}>إزالة</button></div></div>{replacing === index && <ExerciseSearch label="اختار التمرين البديل" onSelect={(exercise) => { update(index, { exerciseName: exercise.name, unavailable: false }); setReplacing(null); }} />}{item.unavailable && <p className="plan-warning">التمرين مؤرشف أو غير متاح. استبدله أو احذفه قبل حفظ اليوم.</p>}<div className="plan-exercise-grid"><label><span>المجموعات</span><input type="number" min="1" max="100" step="1" value={item.sets} onChange={(event) => update(index, { sets: event.target.value })} required/></label><label><span>التكرارات</span><input type="number" min="1" max="1000" step="1" value={item.reps} onChange={(event) => update(index, { reps: event.target.value })} required/></label></div>{[["repsGuidance", "نطاق التكرارات أو حتى الفشل", "مثال: 8-10 أو FAILURE"], ["rir", "RIR", "مثال: 2-0"], ["warmupSets", "مجموعات التسخين", "مثال: 2-1"], ["restGuidance", "الراحة", "مثال: 90 ثانية"]].map(([key, label, placeholder]) => <label key={key}><span>{label} (اختياري)</span><input value={item[key] || ""} onChange={(event) => update(index, { [key]: event.target.value })} maxLength={key === "restGuidance" ? 200 : 80} placeholder={placeholder}/></label>)}<label><span>ملاحظات التمرين (اختياري)</span><input value={item.notes} onChange={(event) => update(index, { notes: event.target.value })} maxLength={1000}/></label></div>)}</div>
      {confirm?.action === "save" ? <div className="plan-confirm"><p>يوجد يوم باسم <bdi>{confirm.day}</bdi>. استبدال تمارينه؟</p><button className="button" type="button" disabled={busy} onClick={save}>تأكيد الاستبدال</button><button className="request-secondary" type="button" disabled={busy} onClick={() => setConfirm(null)}>إلغاء</button></div> : <button className="button" type="submit" disabled={busy}>{busy ? "جاري الحفظ..." : "حفظ اليوم"}</button>}
    </form>
    </fieldset>
  </div>;
}

export default function CoachTrainingPlans() {
  const [directClientId, setDirectClientId] = useState(() => new URLSearchParams(window.location.search).get("client"));
  const [directLoading, setDirectLoading] = useState(!!directClientId);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [clients, setClients] = useState(null);
  const [selected, setSelected] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!directClientId) return;
    let active = true;
    coachRequest(`/user/clients/${encodeURIComponent(directClientId)}`).then((client) => { if (active) setSelected(client); }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل العميل. حاول مرة أخرى."); }).finally(() => { if (active) setDirectLoading(false); });
    return () => { active = false; };
  }, [directClientId, attempt]);
  useEffect(() => { const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [search]);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    const params = new URLSearchParams({ page: String(page), limit: "10", ...(query ? { search: query } : {}) });
    coachRequest(`/user/clients?${params}`).then((data) => { if (active) setClients(data); }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل العملاء. حاول مرة أخرى."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, page, attempt]);
  useEffect(() => {
    if (!selected) return;
    let active = true; setPlanLoading(true); setPlan(null); setError("");
    coachRequest(`/training-plans/clients/${selected._id}`).then((data) => { if (active) setPlan(data.plan); }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل خطة العميل. حاول مرة أخرى."); }).finally(() => { if (active) setPlanLoading(false); });
    return () => { active = false; };
  }, [selected, attempt]);
  return <section className="plans-page"><div className="requests-heading"><div><span className="overview-eyebrow">خطط العملاء</span><h1>الخطط التدريبية</h1><p>اختار العميل ونظّم خطته يوماً بيوم.</p></div></div>
    {error && <div className="coach-error" role="alert">{error} <button className="request-inline-button" type="button" onClick={() => setAttempt((value) => value + 1)}>حاول مرة أخرى</button></div>}
    {directLoading ? <p className="overview-empty" role="status">جاري تحميل العميل...</p> : !selected ? <><label className="client-search"><span>البحث عن عميل</span><input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} placeholder="ابحث بالاسم أو البريد الإلكتروني"/></label><div className="plan-client-list">{loading ? <p className="overview-empty" role="status">جاري تحميل العملاء...</p> : clients && <>{clients.data.length ? clients.data.map((client) => <button className="request-item" type="button" key={client._id} onClick={() => { window.history.replaceState(null, "", "/admin/plans"); setDirectClientId(null); setError(""); setSelected(client); }}><span><strong>{client.firstName} {client.lastName}</strong><small dir="ltr">{client.email}</small></span><span className="request-status">{client.accountStatus === 1 ? "موقوف" : "نشط"}</span></button>) : <p className="overview-empty">لا يوجد عملاء مطابقون.</p>}<div className="request-pagination"><button type="button" disabled={!clients.meta.hasPreviousPage} onClick={() => setPage(page - 1)}>السابق</button><span>{page} / {clients.meta.totalPages}</span><button type="button" disabled={!clients.meta.hasNextPage} onClick={() => setPage(page + 1)}>التالي</button></div></>}</div></> : planLoading ? <p className="overview-empty" role="status">جاري تحميل الخطة...</p> : !error && <PlanEditor key={selected._id} client={selected} plan={plan} onSaved={setPlan} onCancel={() => { window.history.replaceState(null, "", "/admin/plans"); setDirectClientId(null); setSelected(null); setError(""); }}/>}
  </section>;
}
