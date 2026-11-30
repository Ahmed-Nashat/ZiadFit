import React, { useEffect, useRef, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-requests.css";
import ExistingClientRequests from "./ExistingClientRequests";

const fields = [
  ["primaryGoal", "الهدف الأساسي"], ["secondaryGoal", "هدف إضافي"], ["heightCm", "الطول (سم)"], ["weightKg", "الوزن (كجم)"], ["bodyFatPercentage", "نسبة الدهون (%)"], ["energyLevel", "مستوى الطاقة من 10"], ["stress", "التوتر"], ["smoking", "التدخين"], ["medicalHistory", "التاريخ الطبي"], ["trainingExp", "الخبرة التدريبية"], ["trainingDaysPerWeek", "أيام التدريب أسبوعياً"], ["sessionDurationMinutes", "مدة التمرين (دقيقة)"], ["availableEquipment", "المعدات المتاحة"], ["injuriesOrRestrictions", "الإصابات أو القيود"], ["sleepHours", "ساعات النوم"], ["preferredPlan", "الخطة المفضلة"],
];
const formatDate = (value) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }).format(date); };
const expired = (error) => { if (!isAuthenticationError(error)) return false; clearCoachSession(); window.location.replace("/admin/login"); return true; };

function QuestionnaireRequests() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get("request"));
  const selectedIdRef = useRef(null);
  selectedIdRef.current = selectedId;
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [proof, setProof] = useState(null);
  const [proofError, setProofError] = useState("");
  const [proofLoading, setProofLoading] = useState(false);
  const [months, setMonths] = useState(1);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const query = new URLSearchParams({ page: String(page), limit: "10", ...(status ? { status } : {}) });
    coachRequest(`/user/pending-requests?${query}`).then((data) => { if (active) setResult(data); }).catch((err) => { if (active && !expired(err)) setError("تعذر تحميل الطلبات. حاول مرة أخرى."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, version, status]);

  useEffect(() => { setProof(null); setProofError(""); setProofLoading(false); setMonths(1); setConfirming(false); }, [selectedId]);
  const selected = result?.data.find((request) => request._id === selectedId);

  async function showProof() {
    const id = selectedId;
    setProofLoading(true); setProofError("");
    try {
      const data = await coachRequest(`/user/pending-requests/${id}/payment-proof`);
      if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(data?.paymentProof || "")) throw new Error("إثبات التحويل غير متاح.");
      if (selectedIdRef.current === id) setProof(data.paymentProof);
    } catch (err) { if (!expired(err) && selectedIdRef.current === id) setProofError(err.status === 404 ? "لا يوجد إثبات تحويل لهذا العميل." : "تعذر تحميل إثبات التحويل."); }
    finally { if (selectedIdRef.current === id) setProofLoading(false); }
  }

  async function decide(action) {
    if (!selected || actionBusy) return;
    setActionBusy(true); setError(""); setSuccess("");
    try {
      const body = action === "review" ? {} : { months };
      const data = await coachRequest(`/questionnaire/${selected._id}/${action}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (action === "accept") {
        setSelectedId(null); setConfirming(false);
        setSuccess(`تم قبول الطلب. يبدأ الاشتراك ${formatDate(data.subscription.startAt)} وينتهي ${formatDate(data.subscription.endAt)}.`);
      } else setSuccess("تم تسجيل مراجعة الطلب. يمكنك قبوله بعد التواصل مع العميل.");
      setVersion((value) => value + 1);
    } catch (err) { if (!expired(err)) setError(err.message || "تعذر تحديث الطلب. حاول مرة أخرى."); }
    finally { setActionBusy(false); }
  }

  return <section className="requests-page" aria-labelledby="requests-title">
    <div className="requests-heading"><div><span className="overview-eyebrow">متابعة الاشتراكات</span><h1 id="requests-title">طلبات العملاء</h1><p>راجع الإجابات وإثبات التحويل، وتواصل مع العميل قبل قبول الطلب.</p></div>{result && <span className="overview-badge">{result.meta.totalCount} طلبات</span>}</div>
    <div className="request-filters" role="group" aria-label="تصفية الطلبات">{[["", "الكل"], ["pending", "طلبات جديدة"], ["reviewed", "تمت المراجعة"]].map(([value, label]) => <button type="button" key={value} className={status === value ? "selected" : ""} aria-pressed={status === value} disabled={actionBusy} onClick={() => { setStatus(value); setPage(1); setSelectedId(null); }}>{label}</button>)}</div>
    {error && <div className="coach-error" role="alert">{error} <button className="request-inline-button" type="button" onClick={() => setVersion((value) => value + 1)}>تحديث القائمة</button></div>}
    {success && <div className="request-success" role="status">{success}</div>}
    {loading && <div className="overview-state" role="status">جاري تحميل الطلبات...</div>}
    {!loading && result && <div className="requests-layout">
      <div className="request-list" aria-label="قائمة الطلبات">
        {result.data.length === 0 ? <p className="overview-empty">لا توجد طلبات في هذه الصفحة.</p> : result.data.map((request) => <button type="button" disabled={actionBusy} className={`request-item ${selectedId === request._id ? "selected" : ""}`} key={request._id} onClick={() => { setSelectedId(request._id); setError(""); setSuccess(""); }} aria-pressed={selectedId === request._id}><span><strong>{request.clientName || "عميل"}</strong><small>{formatDate(request.submittedAt)}</small></span><span className={`request-status ${request.status}`}>{request.status === "reviewed" ? "تمت المراجعة" : "طلب جديد"}</span></button>)}
        <div className="request-pagination"><button type="button" disabled={actionBusy || !result.meta.hasPreviousPage} onClick={() => { setSelectedId(null); setPage(page - 1); }}>السابق</button><span>{result.meta.currentPage} / {result.meta.totalPages}</span><button type="button" disabled={actionBusy || !result.meta.hasNextPage} onClick={() => { setSelectedId(null); setPage(page + 1); }}>التالي</button></div>
      </div>
      <div className="request-details">{!selected ? <div className="request-placeholder"><h2>اختر طلباً للبدء</h2><p>هتلاقي إجابات العميل وإثبات التحويل هنا.</p></div> : <>
        <div className="request-detail-head"><div><span className="overview-eyebrow">بيانات العميل</span><h2>{selected.clientName || "عميل"}</h2><p>{selected.clientAge != null ? `${selected.clientAge} سنة` : "العمر غير متاح"} · {formatDate(selected.submittedAt)}</p></div><span className={`request-status ${selected.status}`}>{selected.status === "reviewed" ? "تمت المراجعة" : "طلب جديد"}</span></div>
        <div className="request-contact"><span>رقم الهاتف</span>{selected.clientPhoneNumber ? <div className="request-contact-links"><a dir="ltr" href={`tel:${selected.clientPhoneNumber}`}>{selected.clientPhoneNumber}</a>{/^\+[1-9]\d{7,14}$/.test(selected.clientPhoneNumber) && <a className="request-whatsapp" href={`https://wa.me/${selected.clientPhoneNumber.slice(1)}`} target="_blank" rel="noopener noreferrer">تواصل عبر واتساب ↗</a>}</div> : <strong>غير متاح</strong>}</div>
        {selected.coachName && <p className="request-coach">راجع الطلب: {selected.coachName}</p>}
        <h3>إجابات الاستبيان</h3><dl className="request-answers">{fields.filter(([key]) => selected.answers?.[key] !== undefined && selected.answers?.[key] !== null && selected.answers?.[key] !== "").map(([key, label]) => <div key={key}><dt>{label}</dt><dd dir="auto">{String(selected.answers[key])}</dd></div>)}</dl>
        <div className="request-proof"><h3>إثبات التحويل</h3>{!proof && <button className="request-secondary" type="button" disabled={proofLoading} onClick={showProof}>{proofLoading ? "جاري التحميل..." : "عرض صورة التحويل"}</button>}{proofError && <p role="alert">{proofError}</p>}{proof && <img src={proof} alt={`إثبات تحويل ${selected.clientName || "العميل"}`}/>}</div>
        {selected.status === "pending" && <div className="request-actions"><p>بعد مراجعة الإجابات والتواصل مع العميل، سجّل أن الطلب تمت مراجعته.</p><button className="button" type="button" disabled={actionBusy} onClick={() => decide("review")}>{actionBusy ? "جاري الحفظ..." : "تمت المراجعة والتواصل"}</button></div>}
        {selected.status === "reviewed" && <div className="request-actions"><h3>قبول الطلب</h3><p>يبدأ الاشتراك عند قبول الطلب.</p><div className="request-duration" role="group" aria-label="مدة الاشتراك">{[1, 2, 3].map((value) => <button type="button" key={value} aria-pressed={months === value} className={months === value ? "selected" : ""} onClick={() => setMonths(value)}>{value} {value === 1 ? "شهر" : "شهور"}</button>)}</div>{confirming ? <div className="request-confirm"><p>تأكيد قبول الطلب وبدء الاشتراك لمدة {months} {months === 1 ? "شهر" : "شهور"}؟</p><button className="button" type="button" disabled={actionBusy} onClick={() => decide("accept")}>{actionBusy ? "جاري القبول..." : "تأكيد القبول"}</button><button className="request-secondary" type="button" disabled={actionBusy} onClick={() => setConfirming(false)}>إلغاء</button></div> : <button className="button" type="button" onClick={() => setConfirming(true)}>قبول وبدء الاشتراك</button>}</div>}
      </>}</div>
    </div>}
  </section>;
}

export default function CoachRequests() {
  const [view, setView] = useState(() => new URLSearchParams(window.location.search).get("type") === "existing" ? "existing" : "questionnaire");
  return <><div className="request-filters" role="group" aria-label="نوع الطلب">{[["questionnaire", "طلبات الاشتراك"], ["existing", "طلبات العملاء الحاليين"]].map(([value, label]) => <button type="button" key={value} className={view === value ? "selected" : ""} aria-pressed={view === value} onClick={() => setView(value)}>{label}</button>)}</div>{view === "existing" ? <ExistingClientRequests/> : <QuestionnaireRequests/>}</>;
}
