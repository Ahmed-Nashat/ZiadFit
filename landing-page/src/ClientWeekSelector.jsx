import React from "react";
import Dropdown from "./Dropdown";

export default function ClientWeekSelector({ value, onChange }) {
  return <Dropdown className="week-dropdown" label="أسبوع التدريب" value={value} onChange={onChange} options={[1, 2, 3, 4].map((week) => ({ value: week, label: `الأسبوع ${week}` }))}/>;
}
