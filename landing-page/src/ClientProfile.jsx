import React, { useState } from "react";
import { clearClientSession, clientRequest, isClientAuthError } from "./client-session";

export default function ClientProfile({ profile, onUpdated }) {
  const [firstName, setFirstName] = useState(profile.firstName || "");
  const [lastName, setLastName] = useState(profile.lastName || "");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const fail = (error) => { if (isClientAuthError(error)) { clearClientSession(); window.location.replace("/login"); } else setMessage(error instanceof TypeError ? "تعذر الاتصال بالخادم." : error.message || "تعذر حفظ البيانات."); };
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { await clientRequest("/user/update-user", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firstName, lastName, ...(phone.trim() ? { phoneNumber: phone.trim() } : {}) }) }); setPhone(""); setMessage("تم تحديث بياناتك."); onUpdated(); }
    catch (error) { fail(error); } finally { setBusy(false); }
  }
  async function changePassword(event) {
    event.preventDefault(); setMessage("");
    if (newPassword !== confirmation) { setMessage("كلمتا المرور غير متطابقتين."); return; }
    setBusy(true);
    try { await clientRequest("/user/change-password", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword, cPassword: confirmation }) }); clearClientSession(); window.location.replace("/login"); }
    catch (error) { fail(error); } finally { setBusy(false); }
  }
  return <section id="client-profile" className="client-account-card"><span className="client-account-kicker">حسابك</span><h2>الملف الشخصي</h2><p dir="ltr">{profile.email}</p>{message && <p role="status">{message}</p>}{profile.accountStatus === 1 ? <p>تواصل مع الكوتش لتعديل بيانات الحساب الموقوف.</p> : <><form className="client-questionnaire" onSubmit={save}><label>الاسم الأول<input value={firstName} onChange={(event) => setFirstName(event.target.value)} required/></label><label>اسم العائلة<input value={lastName} onChange={(event) => setLastName(event.target.value)} required/></label><label>رقم هاتف جديد (اختياري)<input type="tel" dir="ltr" placeholder="+201012345678" pattern="\+201[0125][0-9]{8}" value={phone} onChange={(event) => setPhone(event.target.value)}/></label><button className="button" type="submit" disabled={busy}>حفظ البيانات</button></form><div className="client-progress-detail client-password-panel"><button type="button" className="client-password-toggle" aria-expanded={passwordOpen} aria-controls="client-password-content" onClick={() => setPasswordOpen((value) => !value)}>تغيير كلمة المرور</button><div id="client-password-content" className={`client-password-content${passwordOpen ? " is-open" : ""}`} inert={!passwordOpen}><div><form className="client-questionnaire" onSubmit={changePassword}><label>كلمة المرور الحالية<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)}/></label><label>كلمة المرور الجديدة<input type="password" autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)}/></label><label>تأكيد كلمة المرور<input type="password" autoComplete="new-password" required value={confirmation} onChange={(event) => setConfirmation(event.target.value)}/></label><button className="button" type="submit" disabled={busy}>تغيير كلمة المرور</button></form><p>بعد التغيير، سجّل الدخول بكلمة المرور الجديدة.</p></div></div></div></>}</section>;
}
