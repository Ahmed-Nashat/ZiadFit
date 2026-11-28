import React, { useEffect, useRef, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-requests.css";
import "./coach-exercises.css";

const emptyForm = { name: "", muscleGroup: "", equipment: "", instructions: "", videoUrl: "" };
const expired = (error) => { if (!isAuthenticationError(error)) return false; clearCoachSession(); window.location.replace("/admin/login"); return true; };
function safeVideo(value) { try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) ? url.href : null; } catch { return null; } }

const groupLabels = { Chest: "الصدر", Back: "الظهر", Shoulders: "الكتف", Biceps: "البايسبس", Triceps: "الترايسبس", Forearms: "الساعد", Legs: "الأرجل", "Hamstrings and glutes": "الخلفية والأرداف", Calves: "السمانة", Core: "عضلات البطن والجذع", "Full body": "الجسم بالكامل", Cardio: "الكارديو" };
function MusclePicker({ value, onChange, groups, all = false, disabled = false }) {
  const menu = useRef(null);
  useEffect(() => {
    const dismiss = (event) => { if (menu.current && !menu.current.contains(event.target)) menu.current.open = false; };
    const escape = (event) => { if (event.key === "Escape" && menu.current?.open) { menu.current.open = false; menu.current.querySelector("summary")?.focus(); } };
    document.addEventListener("pointerdown", dismiss); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, []);
  const normalized = groups.find((group) => group.toLowerCase() === value.trim().toLowerCase()) || value;
  const options = all ? ["", ...groups] : groups;
  return <details className="muscle-picker" ref={menu}><summary aria-label={`المجموعة العضلية: ${groupLabels[normalized] || normalized || (all ? "كل المجموعات" : "اختار المجموعة")}`} onClick={(event) => { if (disabled) event.preventDefault(); }} aria-disabled={disabled}><span>{groupLabels[normalized] || normalized || (all ? "كل المجموعات" : "اختار المجموعة")}</span><span className="period-chevron" aria-hidden="true"/></summary>{!disabled && <div className="muscle-menu">{options.map((group) => <button type="button" key={group || "all"} className={normalized === group ? "selected" : ""} aria-pressed={normalized === group} onClick={() => { onChange(group); menu.current.open = false; menu.current.querySelector("summary")?.focus(); }}>{groupLabels[group] || group || "كل المجموعات"}</button>)}</div>}</details>;
}

export default function CoachExercises() {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [filter, setFilter] = useState({ name: "", muscle: "" });
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [groups, setGroups] = useState([]);
  const [groupError, setGroupError] = useState(false);
  const [groupAttempt, setGroupAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setGroupError(false);
    coachRequest("/exercises/muscle-groups").then((data) => { if (active) setGroups(data); }).catch((err) => { if (active && !expired(err)) setGroupError(true); });
    return () => { active = false; };
  }, [groupAttempt]);

  useEffect(() => { const timer = setTimeout(() => { setFilter({ name: name.trim(), muscle: muscle.trim() }); setPage(1); }, 300); return () => clearTimeout(timer); }, [name, muscle]);
  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ page: String(page), limit: "10", status, ...(filter.name ? { name: filter.name } : {}), ...(filter.muscle ? { muscleGroup: filter.muscle } : {}) });
    setLoading(true); setError("");
    coachRequest(`/exercises?${query}`).then((data) => { if (active) { if (page > 1 && !data.data.length && data.meta.totalPages < page) { setPage(data.meta.totalPages); return; } setList(data); } }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل التمارين. حاول مرة أخرى."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter, status, page, version]);

  function choose(exercise) { setSelected(exercise); setForm(null); setConfirmArchive(false); setError(""); setMessage(""); }
  function newExercise() { setSelected(null); setForm({ ...emptyForm }); setConfirmArchive(false); setError(""); setMessage(""); }
  function editExercise() { setForm({ name: selected.name, muscleGroup: selected.muscleGroup, equipment: selected.equipment, instructions: selected.instructions, videoUrl: selected.videoUrl || "" }); setError(""); }
  function change(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  function switchStatus(value) { setStatus(value); setPage(1); setSelected(null); setForm(null); setConfirmArchive(false); setError(""); setMessage(""); }

  async function save(event) {
    event.preventDefault();
    const fields = { name: form.name.trim(), muscleGroup: groups.find((group) => group.toLowerCase() === form.muscleGroup.trim().toLowerCase()) || "", equipment: form.equipment.trim(), instructions: form.instructions.trim() };
    if (Object.values(fields).some((value) => !value)) { setError("من فضلك أكمل جميع الحقول المطلوبة."); return; }
    const video = form.videoUrl.trim();
    if (video && !safeVideo(video)) { setError("أدخل رابط فيديو صحيح يبدأ بـ http أو https."); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      const body = { ...fields, ...(video ? { videoUrl: video } : selected?.videoUrl ? { videoUrl: null } : {}) };
      const data = await coachRequest(selected ? `/exercises/${selected._id}` : "/exercises", { method: selected ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setSelected(data); setForm(null); setMessage(selected ? "تم تحديث التمرين." : "تمت إضافة التمرين."); setVersion((value) => value + 1);
      if (!selected && status !== "active") { setStatus("active"); setPage(1); }
    } catch (err) { if (!expired(err)) setError(err.message || "تعذر حفظ التمرين."); }
    finally { setSaving(false); }
  }

  async function changeArchive() {
    if (!selected || saving) return;
    setSaving(true); setError(""); setMessage("");
    try {
      await coachRequest(`/exercises/${selected._id}/${selected.isArchived ? "unarchive" : "archive"}`, { method: "PATCH" });
      setMessage(selected.isArchived ? "تمت استعادة التمرين." : "تمت أرشفة التمرين.");
      setSelected(null); setConfirmArchive(false); setVersion((value) => value + 1);
    } catch (err) { if (!expired(err)) setError(err.message || "تعذر تحديث التمرين."); }
    finally { setSaving(false); }
  }

  const video = selected?.videoUrl && safeVideo(selected.videoUrl);
  return <section className="exercises-page" aria-labelledby="exercises-title">
    <div className="requests-heading"><div><span className="overview-eyebrow">إدارة التمارين</span><h1 id="exercises-title">مكتبة التمارين</h1><p>ابحث عن التمارين ونظّم مكتبتك.</p></div><button type="button" className="button exercise-add" disabled={saving} onClick={newExercise}>إضافة تمرين +</button></div>
    <div className="exercise-filters"><label><span>اسم التمرين</span><input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} placeholder="ابحث بالاسم"/></label><div className="exercise-group-field"><span>المجموعة العضلية</span><MusclePicker value={muscle} onChange={setMuscle} groups={groups} all disabled={!groups.length}/></div><div className="exercise-status" role="group" aria-label="حالة التمارين"><button type="button" disabled={saving} className={status === "active" ? "selected" : ""} aria-pressed={status === "active"} onClick={() => switchStatus("active")}>النشطة</button><button type="button" disabled={saving} className={status === "archived" ? "selected" : ""} aria-pressed={status === "archived"} onClick={() => switchStatus("archived")}>المؤرشفة</button></div></div>
    {groupError && <div className="coach-error" role="alert">تعذر تحميل المجموعات العضلية. <button className="request-inline-button" type="button" onClick={() => setGroupAttempt((value) => value + 1)}>حاول مرة أخرى</button></div>}
    {error && <div className="coach-error" role="alert">{error} <button className="request-inline-button" type="button" onClick={() => setVersion((value) => value + 1)}>تحديث القائمة</button></div>}{message && <div className="request-success" role="status">{message}</div>}
    <div className="exercises-layout"><div className="request-list" aria-label="قائمة التمارين">{loading ? <p className="overview-empty" role="status">جاري تحميل التمارين...</p> : list ? <>{list.data.length ? list.data.map((item) => <button type="button" disabled={saving} className={`request-item ${selected?._id === item._id && !form ? "selected" : ""}`} key={item._id} onClick={() => choose(item)} aria-pressed={selected?._id === item._id && !form}><span><strong dir="auto">{item.name}</strong><small dir="auto">{groupLabels[item.muscleGroup] || item.muscleGroup} · {item.equipment}</small></span></button>) : <p className="overview-empty">لا توجد تمارين مطابقة.</p>}<div className="request-pagination"><button type="button" disabled={saving || !list.meta.hasPreviousPage} onClick={() => setPage(page - 1)}>السابق</button><span>{list.meta.currenPage} / {list.meta.totalPages}</span><button type="button" disabled={saving || !list.meta.hasNextPage} onClick={() => setPage(page + 1)}>التالي</button></div></> : !error && <p className="overview-empty">لا توجد بيانات متاحة.</p>}</div>
      <div className="request-details">{form ? <form className="exercise-form" onSubmit={save}><span className="overview-eyebrow">{selected ? "تعديل التمرين" : "تمرين جديد"}</span><h2>{selected ? "تعديل التمرين" : "إضافة تمرين"}</h2><label><span>اسم التمرين</span><input name="name" value={form.name} onChange={change} maxLength={120} required/></label><div className="exercise-group-field"><span>المجموعة العضلية</span><MusclePicker value={form.muscleGroup} onChange={(value) => setForm((current) => ({ ...current, muscleGroup: value }))} groups={groups} disabled={!groups.length}/></div><label><span>المعدات</span><input name="equipment" value={form.equipment} onChange={change} maxLength={120} required/></label><label><span>طريقة أداء التمرين</span><textarea name="instructions" value={form.instructions} onChange={change} maxLength={5000} required/></label><label><span>رابط الفيديو (اختياري)</span><input name="videoUrl" type="url" dir="ltr" value={form.videoUrl} onChange={change} maxLength={2048} placeholder="https://"/></label><div className="exercise-form-actions"><button className="button" type="submit" disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ التمرين"}</button><button className="request-secondary" type="button" disabled={saving} onClick={() => { setForm(null); setError(""); }}>إلغاء</button></div></form> : selected ? <><div className="request-detail-head"><div><span className="overview-eyebrow">تفاصيل التمرين</span><h2 dir="auto">{selected.name}</h2><p dir="auto">{groupLabels[selected.muscleGroup] || selected.muscleGroup} · {selected.equipment}</p></div><span className={`request-status ${selected.isArchived ? "" : "reviewed"}`}>{selected.isArchived ? "مؤرشف" : "نشط"}</span></div><h3>طريقة الأداء</h3><p className="exercise-instructions" dir="auto">{selected.instructions}</p><div className="exercise-video"><h3>فيديو التمرين</h3>{video ? <a href={video} target="_blank" rel="noopener noreferrer">مشاهدة الفيديو ↗</a> : <p>لا يوجد فيديو لهذا التمرين.</p>}</div><div className="exercise-detail-actions">{!selected.isArchived && <button className="request-secondary" type="button" disabled={saving} onClick={editExercise}>تعديل</button>}{selected.isArchived ? <button className="button" type="button" disabled={saving} onClick={changeArchive}>{saving ? "جاري الاستعادة..." : "استعادة التمرين"}</button> : confirmArchive ? <><span>أرشفة هذا التمرين؟</span><button className="request-secondary" type="button" disabled={saving} onClick={changeArchive}>{saving ? "جاري الأرشفة..." : "تأكيد الأرشفة"}</button><button className="request-secondary" type="button" disabled={saving} onClick={() => setConfirmArchive(false)}>إلغاء</button></> : <button className="request-secondary" type="button" disabled={saving} onClick={() => setConfirmArchive(true)}>أرشفة التمرين</button>}</div></> : <div className="request-placeholder"><h2>اختر تمريناً</h2><p>هتلاقي تفاصيل التمرين والفيديو هنا.</p></div>}</div>
    </div>
  </section>;
}
