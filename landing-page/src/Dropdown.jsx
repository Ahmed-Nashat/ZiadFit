import React, { useEffect, useId, useRef, useState } from "react";
import "./dropdown.css";

export default function Dropdown({ label, value, options, onChange, className = "" }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null), trigger = useRef(null), items = useRef([]);
  const id = useId();
  const selected = options.findIndex((option) => option.value === value);
  useEffect(() => {
    if (!open) return;
    items.current[Math.max(0, selected)]?.focus();
    const dismiss = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  const choose = (option) => { onChange(option.value); setOpen(false); trigger.current?.focus(); };
  const onKey = (event, index) => {
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); trigger.current?.focus(); return; }
    const next = event.key === "ArrowDown" ? Math.min(index + 1, options.length - 1) : event.key === "ArrowUp" ? Math.max(index - 1, 0) : event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : null;
    if (next !== null) { event.preventDefault(); items.current[next]?.focus(); }
  };
  return <div className={`site-dropdown ${className}`} ref={root} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <span className="site-dropdown-label" id={`${id}-label`}>{label}</span><div className="site-dropdown-control">
      <button ref={trigger} type="button" className="site-dropdown-trigger" aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) { event.preventDefault(); setOpen(true); } }}><span id={`${id}-value`}>{options[selected]?.label ?? options[0]?.label}</span><span className="site-dropdown-chevron" aria-hidden="true"/></button>
      {open && <div className="site-dropdown-menu" id={id} role="listbox" aria-labelledby={`${id}-label`}>{options.map((option, index) => <button type="button" role="option" aria-selected={option.value === value} tabIndex={-1} key={option.value} ref={(element) => { items.current[index] = element; }} onClick={() => choose(option)} onKeyDown={(event) => onKey(event, index)}>{option.label}</button>)}</div>}
    </div>
  </div>;
}
