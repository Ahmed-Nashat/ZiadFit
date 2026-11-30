import React, { useEffect, useId, useRef, useState } from "react";

export default function ClientWeekSelector({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const options = useRef([]);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    options.current[value - 1]?.focus();
    const dismiss = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  function choose(week) { onChange(week); setOpen(false); trigger.current?.focus(); }
  function onOptionKey(event, week) {
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); trigger.current?.focus(); return; }
    let next;
    if (event.key === "ArrowDown") next = Math.min(4, week + 1);
    else if (event.key === "ArrowUp") next = Math.max(1, week - 1);
    else if (event.key === "Home") next = 1;
    else if (event.key === "End") next = 4;
    else return;
    event.preventDefault(); options.current[next - 1]?.focus();
  }
  return <div className="client-week-control" ref={root} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <span className="client-week-label" id={`${listId}-label`}>أسبوع التدريب</span>
    <div className="client-week-select">
      <button ref={trigger} className="client-week-trigger" type="button" aria-labelledby={`${listId}-label ${listId}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) { event.preventDefault(); setOpen(true); } }}>
        <span id={`${listId}-value`}>الأسبوع {value}</span><svg className={open ? "is-open" : ""} viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {open && <div className="client-week-menu" role="listbox" id={listId} aria-labelledby={`${listId}-label`}>{[1, 2, 3, 4].map((week) => <button type="button" role="option" aria-selected={week === value} tabIndex={-1} ref={(element) => { options.current[week - 1] = element; }} key={week} onKeyDown={(event) => onOptionKey(event, week)} onClick={() => choose(week)}><span>الأسبوع {week}</span>{week === value && <span className="client-week-check" aria-hidden="true">✓</span>}</button>)}</div>}
    </div>
  </div>;
}
