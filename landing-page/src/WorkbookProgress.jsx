import React, { useEffect, useState } from "react";
import Dropdown from "./Dropdown";

const number = (value) => Math.round(value * 100) / 100;
const pct = (value) => value == null ? "—" : `${value}%`;

const cycleLabel = (item) => `${item.current ? "الدورة الحالية" : "دورة سابقة"} — ${item.startedAt ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo" }).format(new Date(item.startedAt)) : ""}${item.endedAt ? ` – ${new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo" }).format(new Date(item.endedAt))}` : ""}`;
function CycleSelector({ cycles, value, onChange }) {
  return <Dropdown className="cycle-dropdown" label="الدورة التدريبية" value={value} onChange={onChange} options={cycles.map((item) => ({ value: item.id, label: cycleLabel(item) }))}/>;
}

function Heading({ eyebrow, title, description }) {
  return <div className="wb-section-heading"><div><span className="wb-eyebrow">{eyebrow}</span><h4>{title}</h4>{description && <p>{description}</p>}</div></div>;
}

function WeekMetric({ label, completed, planned, percent }) {
  return <div className="wb-week-metric"><div className="wb-metric-top"><span>{label}</span><strong dir="ltr">{pct(percent)}</strong></div><div className="wb-track" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, percent ?? 0))}%` }}/></div><small>{planned ? <><bdi>{completed}</bdi> من <bdi>{planned}</bdi> مكتمل</> : "لا توجد خطة لهذا الأسبوع"}</small></div>;
}

function MuscleCard({ muscle, weeks, target }) {
  const average = weeks.reduce((sum, week) => sum + (week.muscles[muscle] || 0), 0) / 4;
  return <article className="wb-detail-card"><div className="wb-card-head"><div><span className="wb-card-label">المجموعة العضلية</span><h5 dir="auto">{muscle}</h5></div><div className="wb-card-summary"><span>المتوسط</span><strong dir="ltr">{average.toFixed(1)}</strong></div></div><div className="wb-week-strip">{weeks.map((week) => <div key={week.week}><span>أسبوع {week.week}</span><strong dir="ltr">{week.muscles[muscle] ?? 0}</strong></div>)}</div><div className="wb-card-foot">الهدف الأسبوعي <strong>{target == null ? "غير محدد" : `${target} مجموعة`}</strong></div></article>;
}

function VolumeCard({ muscle, weeks }) {
  return <article className="wb-detail-card"><div className="wb-card-head"><div><span className="wb-card-label">المجموعة العضلية</span><h5 dir="auto">{muscle}</h5></div></div><div className="wb-volume-list">{weeks.map((week) => { const item = week.performedMuscles[muscle]; return <div className="wb-volume-row" key={week.week}><span>الأسبوع {week.week}</span><span><strong><bdi>{item?.sets ?? 0}</bdi></strong> مجموعة <i aria-hidden="true">·</i> <strong><bdi>{number(item?.volumeKg ?? 0)}</bdi></strong> كجم</span></div>; })}</div></article>;
}

function WeightCard({ exercise }) {
  return <article className="wb-detail-card wb-weight-card"><div className="wb-card-head"><div><span className="wb-card-label">التمرين</span><h5 dir="auto">{exercise.name}</h5></div><div className="wb-card-summary"><span>الأحدث</span><strong><bdi>{exercise.latest ?? "—"}</bdi><small> كجم</small></strong></div></div><div className="wb-week-strip">{exercise.weights.map((weight, index) => <div key={index}><span>أسبوع {index + 1}</span><strong dir="ltr">{weight ?? "—"}</strong></div>)}</div><div className="wb-card-foot">التغير من الأسبوع 1 <strong dir="auto">{exercise.changeKg == null ? "—" : <><bdi dir="ltr">{exercise.changeKg > 0 ? "+" : ""}{exercise.changeKg}</bdi> كجم {exercise.changePercent != null && <bdi dir="ltr">({exercise.changePercent > 0 ? "+" : ""}{exercise.changePercent}%)</bdi>}</>}</strong></div></article>;
}

export default function WorkbookProgress({ load, path, revision = 0 }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [cycles, setCycles] = useState([]);
  const [cycle, setCycle] = useState("current");
  useEffect(() => { setCycle("current"); }, [path]);
  useEffect(() => {
    let active = true;
    load(path.replace(/\/workbook$/, "/cycles")).then((value) => { if (active) setCycles(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [load, path, revision, retry]);
  useEffect(() => {
    let active = true; setData(null); setError(false);
    load(`${path}?cycle=${encodeURIComponent(cycle)}`).then((value) => { if (active) setData(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [load, path, revision, retry, cycle]);
  if (error) return <p role="alert">تعذر تحميل ملخص الأسابيع. <button type="button" onClick={() => setRetry((n) => n + 1)}>حاول مرة أخرى</button></p>;
  if (!data) return <p role="status">جاري تحميل ملخص الأسابيع...</p>;
  const muscles = [...new Set(data.weeks.flatMap((week) => Object.keys(week.muscles)))];
  return <div className="workbook-progress">
    <div className="wb-intro"><span className="wb-eyebrow">نظرة على تقدمك</span><h3>ملخص الأسابيع الأربعة</h3><p>نتائج الدورة المختارة، باستخدام أحدث حصة مكتملة لكل يوم وأسبوع. الحصص القديمة بدون أسبوع غير محسوبة.</p>{cycles.length > 0 && <CycleSelector cycles={cycles} value={cycle} onChange={setCycle}/>}</div>
    <div className="wb-week-grid">{data.weeks.map((week) => <article className="wb-week-card" key={week.week}><div className="wb-week-head"><div><span className="wb-card-label">تقدم الأسبوع</span><h4>الأسبوع {week.week}</h4></div><span className="wb-week-number" aria-hidden="true">{String(week.week).padStart(2, "0")}</span></div><WeekMetric label="الحضور" completed={week.completedSessions} planned={week.plannedSessions} percent={week.attendancePercent}/><WeekMetric label="الالتزام بالتمارين" completed={week.completedExercises} planned={week.plannedExercises} percent={week.adherencePercent}/></article>)}</div>
    <section className="wb-section"><Heading eyebrow="الخطة" title="المجموعات المخططة حسب العضلة" description="عدد المجموعات المحددة في خطتك لكل أسبوع؛ المتوسط محسوب على الأسابيع الأربعة."/>{muscles.length ? <div className="wb-detail-grid">{muscles.map((muscle) => <MuscleCard key={muscle} muscle={muscle} weeks={data.weeks} target={data.muscleTargets?.[muscle]}/>)}</div> : <p className="wb-empty">لا توجد تمارين مخططة.</p>}</section>
    <section className="wb-section"><Heading eyebrow="الحصص المكتملة" title="المجموعات المنفذة وحجم التدريب" description="حجم التدريب هو مجموع الوزن × التكرارات للحصص المحتسبة؛ المجموعات بلا وزن لا تضيف حجماً."/>{muscles.length ? <div className="wb-detail-grid">{muscles.map((muscle) => <VolumeCard key={muscle} muscle={muscle} weeks={data.weeks}/>)}</div> : <p className="wb-empty">لا توجد تمارين مخططة.</p>}</section>
    <section className="wb-section"><Heading eyebrow="تطور الأوزان" title="أعلى وزن لكل تمرين" description="أعلى وزن مسجل بالكيلوجرام في كل أسبوع، بما في ذلك السجل المستورد من الملف، ومقارنته بالأسبوع الأول."/>{data.exerciseWeights.length ? <div className="wb-detail-grid">{data.exerciseWeights.map((exercise) => <WeightCard key={exercise.exerciseId} exercise={exercise}/>)}</div> : <p className="wb-empty">لا توجد أوزان مسجلة في حصص مكتملة.</p>}</section>
  </div>;
}
