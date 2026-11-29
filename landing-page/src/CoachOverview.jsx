import React, { useEffect, useRef, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";

const number = (value) => value == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
const date = (value) => { const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }).format(parsed); };

const periods = [{ value: 7, label: "آخر 7 أيام" }, { value: 30, label: "آخر 30 يوم" }, { value: 90, label: "آخر 90 يوم" }];

function PeriodPicker({ value, onChange }) {
  const menu = useRef(null);
  useEffect(() => {
    const dismiss = (event) => { if (menu.current && !menu.current.contains(event.target)) menu.current.open = false; };
    const escape = (event) => { if (event.key === "Escape" && menu.current?.open) { menu.current.open = false; menu.current.querySelector("summary")?.focus(); } };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, []);
  return <div className="overview-period"><span>الفترة</span><details className="period-picker" ref={menu}><summary aria-label={`الفترة: ${periods.find((period) => period.value === value)?.label}`}><span>{periods.find((period) => period.value === value)?.label}</span><span className="period-chevron" aria-hidden="true"/></summary><div className="period-menu" aria-label="اختيار الفترة">{periods.map((period) => <button key={period.value} type="button" className={value === period.value ? "selected" : ""} aria-pressed={value === period.value} onClick={() => { onChange(period.value); menu.current.open = false; menu.current.querySelector("summary")?.focus(); }}>{period.label}</button>)}</div></details></div>;
}

function TrendPanel({ title, description, values, total, emptyMessage = "لا توجد بيانات كافية للمقارنة خلال الفترة المختارة." }) {
  return <section className="overview-panel"><div className="overview-panel-head"><div><span className="overview-eyebrow">اتجاهات العملاء</span><h2>{title}</h2></div><span className="overview-badge">{number(total)} عميل قابل للمقارنة</span></div><p className="overview-description">{description}</p>
    {!total ? <p className="overview-empty">{emptyMessage}</p> : <div className="overview-trends">{values.map(({ label, value, color }) => <div className="overview-trend" key={label}><div><span>{label}</span><strong>{number(value)}</strong></div><div className="overview-track"><span style={{ width: `${Math.min(100, (value / total) * 100)}%`, backgroundColor: color }}/></div></div>)}</div>}
  </section>;
}

export default function CoachOverview() {
  const [requests, setRequests] = useState(null);
  const [requestError, setRequestError] = useState(false);
  const [needsPlan, setNeedsPlan] = useState(null);
  const [needsPlanError, setNeedsPlanError] = useState(false);
  useEffect(() => {
    let active = true;
    coachRequest("/user/pending-requests?page=1&limit=3").then((result) => { if (active) setRequests(result.data); }).catch((err) => { if (!active) return; if (isAuthenticationError(err)) { clearCoachSession(); window.location.replace("/admin/login"); } else setRequestError(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    coachRequest("/user/clients/needs-plan").then((result) => { if (active) setNeedsPlan(result); }).catch((err) => { if (!active) return; if (isAuthenticationError(err)) { clearCoachSession(); window.location.replace("/admin/login"); } else setNeedsPlanError(true); });
    return () => { active = false; };
  }, []);
  const [days, setDays] = useState(30);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const end = new Date();
    const start = new Date(end.getTime() - days * 86400000);
    const query = new URLSearchParams({ from: start.toISOString(), to: end.toISOString() });
    setLoading(true); setError(""); setData(null);
    coachRequest(`/progress/coach/dashboard?${query}`).then((result) => { if (active) setData(result); }).catch((err) => {
      if (!active) return;
      if (isAuthenticationError(err)) { clearCoachSession(); window.location.replace("/admin/login"); return; }
      setError("تعذر تحميل بيانات لوحة الكوتش. حاول مرة أخرى.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, retry]);

  const cards = data && [
    { label: "إجمالي العملاء", value: data.clients.total, note: "حتى نهاية الفترة" },
    { label: "طلبات تحتاج متابعة", value: data.pendingQuestionnaires, note: "طلبات جديدة وقيد المراجعة" },
    { label: "اشتراكات نشطة", value: data.subscriptions.activeNow, note: "نشطة الآن" },
    { label: "اشتراكات قربت تنتهي", value: data.subscriptions.endingWithinSevenDays, note: "خلال 7 أيام من الآن" },
  ];

  return <div className="overview" aria-label="نظرة عامة على نشاط العملاء">
    <div className="overview-title"><div><span className="overview-eyebrow">لوحة الكوتش</span><h2>نظرة عامة</h2><p>تابع أهم الأرقام وآخر تحديثات عملائك.</p></div><PeriodPicker value={days} onChange={setDays}/></div>
    {loading && <div className="overview-state" role="status">جاري تحميل البيانات...</div>}
    {error && <div className="overview-state" role="alert"><span>{error}</span><button type="button" onClick={() => setRetry((value) => value + 1)}>حاول مرة أخرى</button></div>}
    {data && <>
      <div className="overview-cards">{cards.map((card, index) => <article className="overview-card" key={card.label}><div><span>{card.label}</span><small>{String(index + 1).padStart(2, "0")}</small></div><strong>{number(card.value)}</strong><p>{card.note}</p></article>)}</div>
      <div className="overview-grid">
        <section className="overview-panel overview-activity"><div className="overview-panel-head"><div><span className="overview-eyebrow">نشاط التدريب</span><h2>نشاط التمارين</h2></div><span className="overview-badge">الفترة المختارة</span></div><div className="overview-activity-grid"><div><strong>{number(data.workouts.completedDuringPeriod)}</strong><span>تمرين مكتمل</span></div><div><strong>{number(data.workouts.averagePerClient)}</strong><span>متوسط التمارين لكل عميل</span></div><div><strong>{number(data.clients.checkedInDuringPeriod)}</strong><span>عميل أضاف تحديث وزن</span></div></div><p className="overview-description">المتوسط محسوب على {number(data.workouts.clientsIncluded)} عميل، بما في ذلك العملاء بدون تمارين مكتملة.</p></section>
        <section className="overview-panel overview-checkins"><div className="overview-panel-head"><div><span className="overview-eyebrow">آخر المستجدات</span><h2>آخر تحديثات العملاء</h2></div><span className="overview-badge">الأحدث</span></div>{data.recentCheckIns.length === 0 ? <p className="overview-empty">لا توجد تحديثات حتى الآن.</p> : <ul>{data.recentCheckIns.map((item) => <li key={item._id}><div><strong>{item.clientName || "عميل"}</strong><small>{date(item.createdAt)}</small>{item.note && <p>{item.note}</p>}</div><span>{number(item.weightKg)} كجم</span></li>)}</ul>}<p className="overview-description">أحدث التحديثات، بغض النظر عن الفترة المختارة.</p></section>
        <section className="overview-panel overview-checkins"><div className="overview-panel-head"><div><span className="overview-eyebrow">متابعة الاشتراكات</span><h2>طلبات تحتاج متابعة</h2></div><a className="overview-request-link" href="/admin/requests" onClick={(event) => { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); window.history.pushState(null, "", "/admin/requests"); window.dispatchEvent(new PopStateEvent("popstate")); }}>عرض الطلبات ←</a></div>{requestError ? <p className="overview-empty">تعذر تحميل الطلبات.</p> : !requests ? <p className="overview-empty" role="status">جاري تحميل الطلبات...</p> : requests.length ? <ul>{requests.map((request) => <li key={request._id}><a className="overview-request-item" href={`/admin/requests?request=${encodeURIComponent(request._id)}`} onClick={(event) => { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); window.history.pushState(null, "", event.currentTarget.href); window.dispatchEvent(new PopStateEvent("popstate")); }}><div><strong>{request.clientName || "عميل"}</strong><small>{date(request.submittedAt)}</small></div><span>{request.status === "reviewed" ? "تمت المراجعة" : "طلب جديد"}</span></a></li>)}</ul> : <p className="overview-empty">لا توجد طلبات تحتاج متابعة.</p>}</section>
        <TrendPanel title="اتجاه أحمال التمارين" total={data.exerciseLoads.comparableClients} description="مقارنة الأحمال المسجلة بين تمارين قابلة للمقارنة خلال الفترة." values={[{label:"زيادة فقط",value:data.exerciseLoads.increasedOnly,color:"#e8ff2f"},{label:"انخفاض فقط",value:data.exerciseLoads.decreasedOnly,color:"#6ebcff"},{label:"نتائج مختلطة",value:data.exerciseLoads.mixed,color:"#b5a2ee"},{label:"بدون تغيير",value:data.exerciseLoads.unchanged,color:"#64758d"}]}/>
        <section className="overview-panel overview-checkins"><div className="overview-panel-head"><div><span className="overview-eyebrow">الخطط التدريبية</span><h2>عملاء يحتاجون خطة</h2></div></div>{needsPlanError ? <p className="overview-empty">تعذر تحميل العملاء.</p> : !needsPlan ? <p className="overview-empty" role="status">جاري التحميل...</p> : needsPlan.length ? <><ul>{needsPlan.map((client) => <li key={client._id}><a className="overview-request-item" href={`/admin/plans?client=${encodeURIComponent(client._id)}`} onClick={(event) => { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); window.history.pushState(null, "", event.currentTarget.href); window.dispatchEvent(new PopStateEvent("popstate")); }}><strong>{client.firstName} {client.lastName}</strong><span>إنشاء خطة ←</span></a></li>)}</ul><p className="overview-description">يعرض حتى 5 عملاء يحتاجون خطة.</p></> : <p className="overview-empty">لا يوجد عملاء يحتاجون خطة حالياً.</p>}</section>
      </div>
    </>}
  </div>;
}
