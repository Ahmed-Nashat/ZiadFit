import React, { useEffect, useState } from "react";
import { clearClientSession, clientRequest, isClientAuthError } from "./client-session";

export default function ClientCheckIns({ canSubmit }) {
  const [entries, setEntries] = useState(null);
  const [firstWeight, setFirstWeight] = useState(null);
  const [page, setPage] = useState(1);
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const fail = (err) => { if (isClientAuthError(err)) { clearClientSession(); window.location.replace("/login"); } else setError("تعذر إكمال الطلب. حاول مرة أخرى."); };
  useEffect(() => {
    let live = true; setEntries(null); setError("");
    Promise.all([clientRequest(`/progress/me/check-ins?page=${page}&limit=5`), clientRequest("/progress/me/summary")]).then(([data, summary]) => { if (live) { setEntries(data); setFirstWeight(summary.firstWeightKg); } }).catch((err) => { if (live) fail(err); });
    return () => { live = false; };
  }, [page, refresh]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await clientRequest("/progress/check-ins", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ weightKg: Number(weight), ...(bodyFat !== "" ? { bodyFatPercent: Number(bodyFat) } : {}), ...(note.trim() ? { note: note.trim() } : {}) }) });
      setWeight(""); setBodyFat(""); setNote(""); setPage(1); setRefresh((value) => value + 1);
    } catch (err) { fail(err); } finally { setBusy(false); }
  }
  return <section id="client-checkins" className="client-account-card"><span className="client-account-kicker">متابعتك</span><h2>تحديثاتك للكوتش</h2><p>سجل وزنك وأضف ملاحظة عن تدريبك ليطلع عليها الكوتش.</p>
    {error && <p role="alert">{error} <button type="button" className="client-account-refresh" onClick={() => setRefresh((value) => value + 1)}>حاول مرة أخرى</button></p>}
    {canSubmit && <form className="client-questionnaire" onSubmit={submit}><label>الوزن بالكيلوجرام<input type="number" dir="ltr" min="0.01" max="1000" step="any" required value={weight} onChange={(event) => setWeight(event.target.value)}/></label><label>نسبة الدهون % (اختياري)<input type="number" dir="ltr" min="0" max="100" step="any" value={bodyFat} onChange={(event) => setBodyFat(event.target.value)}/></label><label>ملاحظة (اختياري)<input maxLength="2000" value={note} onChange={(event) => setNote(event.target.value)}/></label><button className="button" disabled={busy} type="submit">{busy ? "جاري الحفظ..." : "حفظ التحديث"}</button></form>}
    <h3>التحديثات السابقة</h3>{!entries && !error ? <p role="status">جاري التحميل...</p> : entries && !entries.data.length ? <p>لا توجد تحديثات سابقة.</p> : entries && <><div className="client-history">{entries.data.map((entry) => <div className="client-progress-detail" key={entry._id}><strong>{entry.weightKg} كجم · {new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(entry.createdAt))}</strong>{firstWeight != null && <p>التغير من البداية: {Math.round((entry.weightKg - firstWeight) * 100) / 100} كجم</p>}{entry.bodyFatPercent != null && <p>نسبة الدهون: {entry.bodyFatPercent}%</p>}{entry.note && <p dir="auto">{entry.note}</p>}</div>)}</div><div className="client-progress-pagination"><button type="button" disabled={!entries.meta.hasPreviousPage} onClick={() => setPage((value) => value - 1)}>السابق</button><span>صفحة {page} من {entries.meta.totalPages}</span><button type="button" disabled={!entries.meta.hasNextPage} onClick={() => setPage((value) => value + 1)}>التالي</button></div></>}
  </section>;
}
