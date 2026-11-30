import React, { useEffect, useState } from "react";

export default function WorkbookProgress({ load, path, revision = 0 }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setData(null); setError(false);
    load(path).then((value) => { if (active) setData(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [load, path, revision, retry]);
  if (error) return <p role="alert">تعذر تحميل ملخص الأسابيع. <button type="button" onClick={() => setRetry((n) => n + 1)}>حاول مرة أخرى</button></p>;
  if (!data) return <p role="status">جاري تحميل ملخص الأسابيع...</p>;
  const muscles = [...new Set(data.weeks.flatMap((week) => Object.keys(week.muscles)))];
  return <div className="workbook-progress"><h3>ملخص الأسابيع الأربعة</h3><p>المقارنة حسب أيام الخطة الحالية، باستخدام أحدث حصة مكتملة لكل يوم وأسبوع. الحصص القديمة بدون أسبوع غير محسوبة.</p>
    <div className="workbook-table"><table><thead><tr><th>الأسبوع</th><th>الحصص المكتملة / المخططة</th><th>الحضور</th><th>التمارين المكتملة / المخططة</th><th>الالتزام</th></tr></thead><tbody>{data.weeks.map((w) => <tr key={w.week}><th>{w.week}</th><td>{w.completedSessions} / {w.plannedSessions}</td><td>{w.attendancePercent == null ? "—" : `${w.attendancePercent}%`}</td><td>{w.completedExercises} / {w.plannedExercises}</td><td>{w.adherencePercent == null ? "—" : `${w.adherencePercent}%`}</td></tr>)}</tbody></table></div>
    <h4>المجموعات المخططة حسب العضلة</h4>{muscles.length ? <div className="workbook-table"><table><thead><tr><th>العضلة</th><th>الهدف</th>{data.weeks.map((w) => <th key={w.week}>الأسبوع {w.week}</th>)}<th>المتوسط</th></tr></thead><tbody>{muscles.map((muscle) => <tr key={muscle}><th>{muscle}</th><td>{data.muscleTargets?.[muscle] ?? "—"}</td>{data.weeks.map((w) => <td key={w.week}>{w.muscles[muscle] || 0}</td>)}<td>{(data.weeks.reduce((sum, w) => sum + (w.muscles[muscle] || 0), 0) / 4).toFixed(1)}</td></tr>)}</tbody></table></div> : <p>لا توجد تمارين مخططة.</p>}
    <h4>المجموعات المنفذة وحجم التدريب</h4><p>حجم التدريب = مجموع الوزن × التكرارات بالكيلوجرام للحصص المحتسبة؛ المجموعات بلا وزن مسجل لا تضيف حجماً.</p>{muscles.length > 0 && <div className="workbook-table"><table><thead><tr><th>العضلة</th>{data.weeks.map((w) => <th key={w.week}>الأسبوع {w.week}</th>)}</tr></thead><tbody>{muscles.map((muscle) => <tr key={muscle}><th>{muscle}</th>{data.weeks.map((w) => <td key={w.week}>{w.performedMuscles[muscle]?.sets || 0} مجموعة · {Math.round((w.performedMuscles[muscle]?.volumeKg || 0) * 100) / 100} كجم</td>)}</tr>)}</tbody></table></div>}
    <h4>أعلى وزن لكل تمرين بالكيلوجرام</h4>{data.exerciseWeights.length ? <div className="workbook-table"><table><thead><tr><th>التمرين</th>{data.weeks.map((w) => <th key={w.week}>الأسبوع {w.week}</th>)}<th>الأحدث</th><th>التغير من الأسبوع 1</th></tr></thead><tbody>{data.exerciseWeights.map((exercise) => <tr key={exercise.exerciseId}><th dir="auto">{exercise.name}</th>{exercise.weights.map((weight, index) => <td key={index}>{weight ?? "—"}</td>)}<td>{exercise.latest ?? "—"}</td><td>{exercise.changeKg == null ? "—" : `${exercise.changeKg} كجم${exercise.changePercent == null ? "" : ` (${exercise.changePercent}%)`}`}</td></tr>)}</tbody></table></div> : <p>لا توجد أوزان مسجلة في حصص مكتملة.</p>}
  </div>;
}
