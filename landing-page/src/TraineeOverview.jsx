import React, { useEffect, useState } from "react";
import Dropdown from "./Dropdown";
import "./trainee-overview.css";

const show = (value, suffix = "") => value == null || value === "" ? "—" : `${value}${suffix}`;
const date = (value) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo" }).format(new Date(value)) : "—";
function Fields({ items }) { return <div className="trainee-fields">{items.map(([label, value]) => <div key={label}><span>{label}</span><strong dir="auto">{value}</strong></div>)}</div>; }

export default function TraineeOverview({ load, path, revision = 0 }) {
  const [data, setData] = useState(null), [error, setError] = useState(false), [attempt, setAttempt] = useState(0), [week, setWeek] = useState(1);
  useEffect(() => {
    let live = true; setData(null); setError(false);
    load(path).then((value) => { if (live) setData(value); }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [load, path, revision, attempt]);
  if (error) return <section className="trainee-overview"><p role="alert">تعذر تحميل الملخص. <button type="button" onClick={() => setAttempt((n) => n + 1)}>حاول مرة أخرى</button></p></section>;
  if (!data) return <section className="trainee-overview"><p role="status">جاري تحميل الملخص...</p></section>;
  const a = data.answers || {}, muscles = Object.entries(data.weeks.find((item) => item.week === week)?.muscles || {});
  return <section className="trainee-overview" dir="rtl"><div className="trainee-overview-heading"><div><span>COACH ZYEAD · 4 WEEKS</span><h2>ملخص المتدرب</h2><p>بياناتك وخطتك وتقدمك في الدورة الحالية</p></div></div>
    <div className="trainee-overview-grid"><section className="trainee-panel"><h3>بيانات المتدرب</h3><Fields items={[["الاسم", show(data.name)], ["العمر", show(data.age, " سنة")], ["الطول", show(a.heightCm, " سم")], ["الهدف الأساسي", show(a.primaryGoal)], ["بداية الدورة", date(data.cycleStartedAt)], ["الإصابات والقيود", show(a.injuriesOrRestrictions)], ["الكوتش", show(data.coachName)]]}/></section>
    <section className="trainee-panel"><h3>ملخص التقدم</h3><div className="trainee-progress"><div><span>الالتزام بالتمارين</span><strong>{show(data.adherencePercent, "%")}</strong></div><div><span>التمارين المكتملة / المخططة</span><strong dir="ltr">{data.completedExercises} / {data.plannedExercises}</strong></div><div><span>الوزن الحالي</span><strong>{show(data.currentWeightKg, " كجم")}</strong></div><div><span>الوزن عند البداية</span><strong>{show(data.startingWeightKg, " كجم")}</strong></div><div><span>التغير من البداية</span><strong>{show(data.weightChangeKg, " كجم")}</strong></div></div><p className="trainee-note">الالتزام محسوب من أحدث حصة مكتملة لكل يوم في الدورة. وزن البداية من الاستبيان أو أول تحديث وزن.</p></section>
    <section className="trainee-panel"><h3>الخلفية التدريبية</h3><Fields items={[["الخبرة", show(a.trainingExp)], ["أيام التدريب أسبوعياً", show(a.trainingDaysPerWeek)], ["مدة الحصة", show(a.sessionDurationMinutes, " دقيقة")], ["الهدف الإضافي", show(a.secondaryGoal)], ["التاريخ الطبي", show(a.medicalHistory)]]}/></section>
    <section className="trainee-panel"><h3>الصحة ونمط الحياة</h3><Fields items={[["نسبة الدهون في الاستبيان", show(a.bodyFatPercentage, "%")], ["الطاقة", show(a.energyLevel, " / 10")], ["التوتر", show(a.stress)], ["النوم", show(a.sleepHours, " ساعات")], ["التدخين", show(a.smoking)]]}/></section></div>
    <section className="trainee-panel trainee-muscles"><div className="trainee-muscles-heading"><div><h3>المجموعات المخططة لكل عضلة</h3><p>حسب التمارين وتصنيف العضلات في خطتك.</p></div><Dropdown label="الأسبوع" value={week} onChange={setWeek} options={[1, 2, 3, 4].map((n) => ({ value: n, label: `الأسبوع ${n}` }))}/></div>{muscles.length ? <><div className="trainee-muscle-grid">{muscles.map(([muscle, count]) => <div key={muscle}><span dir="auto">{muscle}</span><strong>{count}</strong></div>)}</div><div className="trainee-total"><span>إجمالي المجموعات المخططة</span><strong>{muscles.reduce((sum, [, count]) => sum + count, 0)}</strong></div></> : <p className="trainee-note">لا توجد تمارين مخططة لهذا الأسبوع.</p>}</section>
  </section>;
}
