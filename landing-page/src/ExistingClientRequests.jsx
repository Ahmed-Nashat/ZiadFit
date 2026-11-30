import React, { useEffect, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./existing-client-requests.css";

const isoDate = (value) => value ? new Date(`${value}T00:00:00.000Z`).toISOString() : "";
function endDate(start, months) { if (!start) return ""; const date = new Date(isoDate(start)), day = date.getUTCDate(); date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + months); const max = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate(); date.setUTCDate(Math.min(day, max)); return date.toISOString().slice(0, 10); }
const needsReps = (exercise) => !Number.isInteger(exercise.reps) || exercise.reps < 1 || exercise.reps > 1000;

function WorkbookReview({ preview, defaultReps, setDefaultReps, fillMissingReps, updateReps, applyExerciseReps }) {
  const [values, setValues] = useState({});
  const grouped = new Map();
  preview.days.forEach((day) => day.exercises.forEach((exercise) => {
    if (!needsReps(exercise)) return;
    const key = exercise.exerciseName.trim().toLowerCase();
    if (!grouped.has(key)) grouped.set(key, { name: exercise.exerciseName, weeks: new Set(), count: 0 });
    const group = grouped.get(key); group.weeks.add(day.weekNumber); group.count++;
  }));
  const pending = [...grouped.entries()];
  const otherWarnings = preview.warnings.filter((warning) => !warning.startsWith("حدد التكرارات المستهدفة للتمرين"));
  const totalExercises = preview.days.reduce((total, day) => total + day.exercises.length, 0);
  return <div className="existing-preview">
    <div className="import-heading"><div><span className="import-eyebrow">معاينة الملف</span><h3>راجع الخطة قبل التفعيل</h3><p>اتأكد من التمارين والتكرارات، ثم حدد مدة الاشتراك.</p></div><span className={`import-status ${pending.length ? "needs-review" : "ready"}`}>{pending.length ? "تحتاج مراجعة" : "التكرارات مكتملة"}</span></div>
    <div className="import-stats"><div><strong>{preview.days.length}</strong><span>يوم تدريبي</span></div><div><strong>{totalExercises}</strong><span>تمرين مستورد</span></div><div><strong>{pending.length}</strong><span>تمرين يحتاج تكرارات</span></div></div>
    <div className="import-note"><strong>ماذا تم استيراده؟</strong><p>الأيام والتمارين والمجموعات وتعليمات التكرار والراحة المتاحة في الملف. التمارين الجديدة تُضاف للمكتبة دون تصنيف؛ راجع تصنيفها وتعليماتها لاحقاً.</p>{otherWarnings.length > 0 && <ul>{otherWarnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}</div>
    {pending.length > 0 && <section className="import-review" aria-labelledby="missing-reps-title"><div className="import-review-heading"><div><span className="import-eyebrow">خطوة مطلوبة</span><h4 id="missing-reps-title">حدد التكرارات الناقصة</h4><p>بعض التمارين مكتوب لها FAILURE أو لا تحتوي على رقم. أدخل عدداً مستهدفاً لكل تمرين حتى يمكن متابعة إنجازه. ستظل تعليمات الملف ظاهرة للعميل.</p></div><span className="import-count">{pending.length}</span></div>
      <div className="existing-fill-reps"><label>نفس العدد لكل الخانات الناقصة<input type="number" min="1" max="1000" value={defaultReps} onChange={(event) => setDefaultReps(event.target.value)} placeholder="مثال: 10"/></label><button type="button" className="request-secondary" onClick={fillMissingReps}>تطبيق على الكل</button></div>
      <div className="import-missing-list">{pending.map(([key, group]) => <div className="import-missing-item" key={key}><div><strong dir="auto">{group.name}</strong><span>الأسبوع {Array.from(group.weeks).sort((a, b) => a - b).join("، ")} · {group.count} {group.count === 1 ? "موضع" : "مواضع"}</span></div><label><span className="import-sr-only">التكرارات المستهدفة لتمرين {group.name}</span><input type="number" min="1" max="1000" placeholder="العدد" value={values[key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}/></label><button type="button" className="request-secondary" onClick={() => applyExerciseReps(key, values[key])}>تطبيق</button></div>)}</div>
    </section>}
    <div className="import-days-heading"><h4>تفاصيل الخطة</h4><p>افتح أي يوم لمراجعة التمارين أو تعديل تكراراته.</p></div>
    {preview.days.map((day, dayIndex) => <details key={`${day.weekNumber}-${day.name}-${dayIndex}`}><summary><span>الأسبوع {day.weekNumber} · <bdi>{day.name}</bdi></span><span>{day.exercises.length} تمارين</span></summary>{day.exercises.map((exercise, exerciseIndex) => <div className="existing-exercise" key={`${exercise.exerciseName}-${exerciseIndex}`}><strong dir="auto">{exercise.exerciseName}</strong><span>{exercise.sets} مجموعات · {exercise.repsGuidance || "بدون نطاق"}</span><label>التكرارات المستهدفة <input type="number" min="1" max="1000" value={exercise.reps ?? ""} onChange={(event) => updateReps(dayIndex, exerciseIndex, event.target.value)}/></label></div>)}</details>)}
  </div>;
}

export default function ExistingClientRequests() {
  const [requests, setRequests] = useState(null), [selected, setSelected] = useState(null), [preview, setPreview] = useState(null), [filter, setFilter] = useState("pending"), [start, setStart] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" })), [months, setMonths] = useState(1), [end, setEnd] = useState(() => endDate(new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }), 1)), [title, setTitle] = useState("Training plan"), [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState(""), [version, setVersion] = useState(0), [confirm, setConfirm] = useState(""), [defaultReps, setDefaultReps] = useState("");
  useEffect(() => { let live = true; coachRequest("/existing-clients").then((data) => { if (live) setRequests(data); }).catch((err) => { if (isAuthenticationError(err)) { clearCoachSession(); window.location.replace("/admin/login"); } else if (live) setError("تعذر تحميل الطلبات."); }); return () => { live = false; }; }, [version]);
  const client = requests?.find((item) => item.id === selected);
  function choose(item) { setSelected(item.id); setPreview(null); setError(""); setMessage(""); setConfirm(""); }
  async function upload(event) {
    const file = event.target.files?.[0]; setPreview(null); setError("");
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 1_500_000) { setError("اختر ملف XLSX لا يزيد عن 1.5 ميجابايت."); return; }
    setBusy(true);
    try { const base64 = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = reject; reader.readAsDataURL(file); }); const data = await coachRequest(`/existing-clients/${client.id}/preview`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file: base64 }) }); setPreview(data); }
    catch (err) { setError(err.message || "تعذر قراءة الملف."); } finally { setBusy(false); }
  }
  function updateReps(dayIndex, exerciseIndex, value) { setPreview((current) => ({ ...current, days: current.days.map((day, i) => i !== dayIndex ? day : { ...day, exercises: day.exercises.map((exercise, j) => j !== exerciseIndex ? exercise : { ...exercise, reps: value === "" ? null : Number(value) }) }) })); }
  function fillMissingReps() { const reps = Number(defaultReps); if (!Number.isInteger(reps) || reps < 1 || reps > 1000) { setError("أدخل عدداً صحيحاً للتكرارات من 1 إلى 1000."); return; } setError(""); setPreview((current) => ({ ...current, days: current.days.map((day) => ({ ...day, exercises: day.exercises.map((exercise) => needsReps(exercise) ? { ...exercise, reps } : exercise) })) })); }
  function applyExerciseReps(key, value) {
    const reps = Number(value);
    if (!Number.isInteger(reps) || reps < 1 || reps > 1000) { setError("أدخل عدداً صحيحاً للتكرارات من 1 إلى 1000."); return; }
    setError("");
    setPreview((current) => ({ ...current, days: current.days.map((day) => ({ ...day, exercises: day.exercises.map((exercise) => needsReps(exercise) && exercise.exerciseName.trim().toLowerCase() === key ? { ...exercise, reps } : exercise) })) }));
  }
  async function decide(action) {
    setBusy(true); setError("");
    try {
      let result;
      if (action === "approve") {
        if (!preview || preview.days.some((day) => day.exercises.some((item) => !Number.isInteger(item.reps) || item.reps < 1 || item.reps > 1000))) throw new Error("راجع الخطة وحدد عدد التكرارات لكل تمرين قبل القبول.");
        if (!start || !end || end <= start) throw new Error("حدد تاريخ بداية ونهاية صحيحين.");
        result = await coachRequest(`/existing-clients/${client.id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, startAt: isoDate(start), endAt: isoDate(end), days: preview.days }) });
      } else result = await coachRequest(`/existing-clients/${client.id}/reject`, { method: "POST" });
      setSelected(null); setPreview(null); setConfirm(""); setVersion((n) => n + 1); setMessage((action === "approve" ? "تم قبول العميل وتفعيل الاشتراك." : "تم رفض الطلب.") + (result?.emailSent ? " تم إرسال بريد للعميل." : " تعذر إرسال البريد؛ يرجى التواصل مع العميل."));
    } catch (err) { setError(err.message || "تعذر تحديث الطلب."); } finally { setBusy(false); }
  }
  return <div className="existing-requests"><h2>طلبات العملاء الحاليين</h2><p>راجع بيانات العميل وملف التمرين قبل تفعيل الحساب.</p><div className="request-filters">{[["pending","بانتظار المراجعة"],["approved","تم القبول"],["rejected","مرفوض"]].map(([value,label]) => <button type="button" key={value} disabled={busy} className={filter === value ? "selected" : ""} onClick={() => { setFilter(value); setSelected(null); }}>{label}</button>)}</div>{error && <p className="coach-error" role="alert">{error}</p>}{message && <p className="request-success" role="status">{message}</p>}{!requests ? <p>جاري تحميل الطلبات...</p> : <div className="requests-layout"><div className="request-list">{requests.filter((item) => item.status === filter).map((item) => <button type="button" key={item.id} disabled={busy} className={`request-item ${selected === item.id ? "selected" : ""}`} onClick={() => choose(item)}><span><strong>{item.name}</strong><small dir="ltr">{item.email}</small></span></button>)}{!requests.some((item) => item.status === filter) && <p className="overview-empty">لا توجد طلبات.</p>}</div><div className="request-details">{client ? <><h3>{client.name}</h3><p dir="ltr">{client.email}</p><p dir="ltr">{client.phoneNumber}</p>{client.status === "pending" && <><label className="existing-field">ملف الخطة التدريبية (.xlsx)<input type="file" accept=".xlsx" onChange={upload} disabled={busy}/></label>{preview && <><WorkbookReview key={client.id} preview={preview} defaultReps={defaultReps} setDefaultReps={setDefaultReps} fillMissingReps={fillMissingReps} updateReps={updateReps} applyExerciseReps={applyExerciseReps}/><label className="existing-field">اسم الخطة<input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)}/></label><div className="existing-dates"><label className="existing-field">بداية الاشتراك<input type="date" value={start} onChange={(event) => { setStart(event.target.value); setEnd(endDate(event.target.value, months)); }}/></label><label className="existing-field">المدة بالأشهر<input type="number" min="1" max="36" value={months} onChange={(event) => { const n = Number(event.target.value); setMonths(n); if (Number.isInteger(n) && n > 0 && n <= 36) setEnd(endDate(start, n)); }}/></label><label className="existing-field">نهاية الاشتراك<input type="date" value={end} onChange={(event) => setEnd(event.target.value)}/></label></div></>}{confirm ? <div className="plan-confirm"><p>{confirm === "approve" ? "تأكيد قبول الطلب وتفعيل الاشتراك بالخطة المعروضة؟" : "تأكيد رفض طلب العميل؟"}</p><button type="button" className="button" disabled={busy} onClick={() => decide(confirm)}>تأكيد</button><button type="button" className="request-secondary" disabled={busy} onClick={() => setConfirm("")}>إلغاء</button></div> : <div className="request-actions"><button type="button" className="button" disabled={!preview || busy || preview.days.some((day) => day.exercises.some(needsReps))} onClick={() => setConfirm("approve")}>قبول وتفعيل</button><button type="button" className="request-secondary" disabled={busy} onClick={() => setConfirm("reject")}>رفض الطلب</button></div>}</>}</> : <p>اختر طلباً لعرض التفاصيل.</p>}</div></div>}</div>;
}
