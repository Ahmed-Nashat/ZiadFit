import React, { useId, useState } from "react";
import { clearCoachSession, coachRequest, isAuthenticationError } from "./coach-session";
import "./coach-account.css";

function PasswordField({ label, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return <div className="coach-account-field"><label htmlFor={id}>{label}</label><div className="coach-account-password"><input id={id} type={visible ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} minLength={autoComplete === "new-password" ? 8 : 1} maxLength={autoComplete === "new-password" ? 20 : 72} required dir="ltr"/><button type="button" aria-label={`${visible ? "إخفاء" : "إظهار"} ${label}`} aria-pressed={visible} onClick={() => setVisible((current) => !current)}>{visible ? "إخفاء" : "إظهار"}</button></div></div>;
}

export default function CoachAccount({ profile, onUpdated }) {
  const [firstName, setFirstName] = useState(profile.firstName || ""), [lastName, setLastName] = useState(profile.lastName || ""), [phone, setPhone] = useState(profile.phoneNumber || "");
  const [currentPassword, setCurrentPassword] = useState(""), [newPassword, setNewPassword] = useState(""), [confirmation, setConfirmation] = useState("");
  const [profileBusy, setProfileBusy] = useState(false), [passwordBusy, setPasswordBusy] = useState(false), [profileMessage, setProfileMessage] = useState(""), [profileError, setProfileError] = useState(""), [passwordError, setPasswordError] = useState("");
  const fail = (error, setError) => { if (isAuthenticationError(error)) { clearCoachSession(); window.location.replace("/admin/login"); return; } setError(error instanceof TypeError ? "تعذر الاتصال بالخادم. حاول مرة أخرى." : error.message || "تعذر حفظ البيانات. حاول مرة أخرى."); };
  async function saveProfile(event) {
    event.preventDefault(); setProfileError(""); setProfileMessage(""); setProfileBusy(true);
    try { const updated = await coachRequest("/user/update-user", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim(), phoneNumber: phone.trim() }) }); setFirstName(updated.firstName); setLastName(updated.lastName); setPhone(updated.phoneNumber); onUpdated(updated); setProfileMessage("تم حفظ بيانات الحساب."); }
    catch (error) { fail(error, setProfileError); } finally { setProfileBusy(false); }
  }
  async function changePassword(event) {
    event.preventDefault(); setPasswordError("");
    if (newPassword !== confirmation) { setPasswordError("كلمتا المرور غير متطابقتين."); return; }
    setPasswordBusy(true);
    try { await coachRequest("/user/change-password", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword, cPassword: confirmation }) }); clearCoachSession(); window.location.replace("/admin/login?passwordChanged=1"); }
    catch (error) { if (error.status === 400) setPasswordError("راجع كلمة المرور الحالية وتأكد من أن كلمة المرور الجديدة من 8 إلى 20 حرفاً."); else fail(error, setPasswordError); } finally { setPasswordBusy(false); }
  }
  return <section className="coach-account" aria-labelledby="coach-account-title"><div className="requests-heading"><div><span className="overview-eyebrow">إعدادات الحساب</span><h1 id="coach-account-title">حساب الكوتش</h1><p>حدّث بيانات التواصل وكلمة المرور الخاصة بك.</p></div></div>
    <div className="coach-account-grid"><section className="coach-account-card"><div className="coach-account-card-head"><span className="overview-eyebrow">البيانات الشخصية</span><h2>بيانات الحساب</h2><p>تظهر هذه البيانات في حسابك.</p></div><div className="coach-account-email"><span>البريد الإلكتروني</span><strong dir="ltr">{profile.email}</strong></div>{profileMessage && <p className="coach-account-success" role="status">{profileMessage}</p>}{profileError && <p className="coach-error" role="alert">{profileError}</p>}<form onSubmit={saveProfile} className="coach-account-form"><div className="coach-account-fields"><label className="coach-account-field"><span>الاسم الأول</span><input value={firstName} onChange={(event) => setFirstName(event.target.value)} minLength={3} maxLength={20} autoComplete="given-name" required/></label><label className="coach-account-field"><span>اسم العائلة</span><input value={lastName} onChange={(event) => setLastName(event.target.value)} minLength={3} maxLength={20} autoComplete="family-name" required/></label><label className="coach-account-field coach-account-field-wide"><span>رقم الهاتف</span><input type="tel" dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+201012345678" pattern="\\+201[0125][0-9]{8}" title="اكتب رقم مصري بصيغة +201012345678" autoComplete="tel" required/></label></div><button className="button" type="submit" disabled={profileBusy || passwordBusy}>{profileBusy ? "جاري الحفظ..." : "حفظ البيانات"}</button></form></section>
    <section className="coach-account-card"><div className="coach-account-card-head"><span className="overview-eyebrow">الأمان</span><h2>تغيير كلمة المرور</h2><p>بعد التغيير، سجّل الدخول من جديد بكلمة المرور الجديدة.</p></div>{passwordError && <p className="coach-error" role="alert">{passwordError}</p>}<form onSubmit={changePassword} className="coach-account-form"><div className="coach-account-fields"><div className="coach-account-field-wide"><PasswordField label="كلمة المرور الحالية" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password"/></div><PasswordField label="كلمة المرور الجديدة" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password"/><PasswordField label="تأكيد كلمة المرور الجديدة" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password"/></div><p className="coach-account-hint">من 8 إلى 20 حرفاً.</p><button className="button" type="submit" disabled={passwordBusy || profileBusy}>{passwordBusy ? "جاري التغيير..." : "تغيير كلمة المرور"}</button></form></section></div>
  </section>;
}
