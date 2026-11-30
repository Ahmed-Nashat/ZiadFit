import React, { useEffect, useState } from "react";
import "./imported-history.css";

export default function ImportedHistory({ load, path, revision = 0 }) {
  const [history, setHistory] = useState(null), [error, setError] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setHistory(null); setError(false); load(path).then((data) => { if (active) setHistory(data); }).catch(() => { if (active) setError(true); }); return () => { active = false; }; }, [load, path, revision, retry]);
  if (error) return <div className="imported-history"><p role="alert">تعذر تحميل السجل المستورد. <button type="button" onClick={() => setRetry((n) => n + 1)}>حاول مرة أخرى</button></p></div>;
  if (!history) return <p role="status">جاري تحميل السجل المستورد...</p>;
  if (!history.length) return null;
  return <section className="imported-history"><div className="imported-history-head"><span>من ملف الخطة</span><h3>سجل الأداء السابق</h3><p>هذه البيانات مستوردة من ملف التمرين. التاريخ غير مسجل، وبعض المجموعات قد تكون ناقصة؛ لا تُحسب كحصص مكتملة.</p></div><div className="imported-history-list">{history.map((workout) => <details key={workout._id}><summary><strong dir="auto">{workout.dayName}</strong><span>الأسبوع {workout.weekNumber} · التاريخ غير مسجل</span></summary><div className="imported-history-exercises">{workout.exercises.map((exercise, index) => <div key={`${exercise.exerciseName}-${index}`}><strong dir="auto">{exercise.exerciseName}</strong>{exercise.sets.map((set) => <p key={set.setNumber}>مجموعة <bdi>{set.setNumber}</bdi> · <bdi>{set.reps ?? set.repsText ?? "غير مسجل"}</bdi> تكرار · <bdi>{set.weightKg != null ? `${set.weightKg} كجم${set.weightText ? ` (${set.weightText})` : ""}` : set.weightText || "الوزن غير مسجل"}</bdi></p>)}</div>)}</div></details>)}</div></section>;
}
