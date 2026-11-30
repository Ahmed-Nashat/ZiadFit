import React, { useEffect, useId, useRef, useState } from "react";
import "./date-picker.css";

export default function DatePicker({ value, onChange, label, maxDate, disabled = false, defaultYearOffset = 0 }) {
  const id = useId(), wrapper = useRef(null), trigger = useRef(null);
  const today = new Date();
  const selected = value ? new Date(`${value}T00:00:00`) : null;
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(selected?.getFullYear() ?? today.getFullYear() + defaultYearOffset);
  const [yearText, setYearText] = useState(String(selected?.getFullYear() ?? today.getFullYear() + defaultYearOffset));
  const [month, setMonth] = useState(selected?.getMonth() ?? today.getMonth());
  const maximum = maxDate ? new Date(`${maxDate}T00:00:00`) : null;
  useEffect(() => {
    if (!value) return;
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return;
    setYear(date.getFullYear()); setYearText(String(date.getFullYear())); setMonth(date.getMonth());
  }, [value]);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!wrapper.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", dismiss); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);
  const firstDay = new Date(year, month, 1).getDay(), total = new Date(year, month + 1, 0).getDate();
  const move = (amount) => { const next = new Date(year, month + amount, 1); setYear(next.getFullYear()); setYearText(String(next.getFullYear())); setMonth(next.getMonth()); };
  const commitYear = () => { const next = Math.max(1900, Math.min(maximum?.getFullYear() ?? 9999, Number(yearText) || year)); setYear(next); setYearText(String(next)); };
  const choose = (day) => { onChange(`${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`); setOpen(false); trigger.current?.focus(); };
  const monthName = new Intl.DateTimeFormat("ar-EG", { month: "long" }).format(new Date(year, month, 1));
  const nextDisabled = !!maximum && year * 12 + month >= maximum.getFullYear() * 12 + maximum.getMonth();
  return <div className="date-picker" ref={wrapper}><span className="date-picker-label" id={`${id}-label`}>{label}</span>
    <button ref={trigger} type="button" className="date-picker-trigger" aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open} aria-controls={`${id}-calendar`} disabled={disabled} onClick={() => setOpen((current) => !current)}><span id={`${id}-value`} dir="ltr">{value || "YYYY-MM-DD"}</span><span aria-hidden="true">▦</span></button>
    {open && <div id={`${id}-calendar`} className="date-picker-calendar" role="group" aria-label={`اختيار ${label}`}>
      <div className="date-picker-head"><button type="button" aria-label="الشهر السابق" onClick={() => move(-1)} disabled={year <= 1900 && month === 0}>‹</button><strong>{monthName}</strong><input type="number" aria-label="السنة" min="1900" max={maximum?.getFullYear() ?? 9999} value={yearText} onChange={(event) => setYearText(event.target.value)} onBlur={commitYear} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}/><button type="button" aria-label="الشهر التالي" onClick={() => move(1)} disabled={nextDisabled || (year >= 9999 && month === 11)}>›</button></div>
      <div className="date-picker-grid" dir="ltr">{["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => <span className="date-picker-weekday" key={day}>{day}</span>)}{Array.from({ length: firstDay }, (_, index) => <span key={`blank-${index}`}/>)}{Array.from({ length: total }, (_, index) => { const day = index + 1, current = new Date(year, month, day); const isSelected = value === `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`; return <button type="button" key={day} className={isSelected ? "selected" : ""} aria-label={`${day} ${monthName} ${year}`} aria-pressed={isSelected} disabled={!!maximum && current > maximum} onClick={() => choose(day)}>{day}</button>; })}</div>
    </div>}
  </div>;
}
