import React, { useEffect, useRef, useState } from "react";
import "./auth.css";

const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "/api");

async function request(path, body) {
  const response = await fetch(`${apiBase}/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(result.errors) ? result.errors.map((item) => item.message).filter(Boolean).join("، ") : "";
    throw new Error(details || result.message || "حدث خطأ. حاول مرة أخرى.");
  }
  return result.data;
}

function Field({ label, name, type = "text", value, onChange, ...props }) {
  const [visible, setVisible] = useState(false);
  if (type !== "password") return <label className="auth-field"><span>{label}</span><input name={name} type={type} value={value} onChange={onChange} {...props} /></label>;
  return <div className="auth-field"><label htmlFor={`auth-${name}`}>{label}</label><div className="auth-password"><input id={`auth-${name}`} name={name} type={visible ? "text" : "password"} value={value} onChange={onChange} {...props}/><button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? `إخفاء ${label}` : `إظهار ${label}`} aria-pressed={visible}>{visible ? "إخفاء" : "إظهار"}</button></div></div>;
}

function DatePicker({ value, onChange }) {
  const today = new Date();
  const selected = value ? new Date(`${value}T00:00:00`) : null;
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(selected?.getFullYear() ?? today.getFullYear() - 20);
  const [yearText, setYearText] = useState(String(selected?.getFullYear() ?? today.getFullYear() - 20));
  const [month, setMonth] = useState(selected?.getMonth() ?? today.getMonth());
  const wrapper = useRef(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!wrapper.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", dismiss); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);
  const firstDay = new Date(year, month, 1).getDay();
  const total = new Date(year, month + 1, 0).getDate();
  const move = (amount) => { const next = new Date(year, month + amount, 1); setYear(next.getFullYear()); setYearText(String(next.getFullYear())); setMonth(next.getMonth()); };
  const commitYear = () => { const next = Math.max(1900, Math.min(today.getFullYear(), Number(yearText) || year)); setYear(next); setYearText(String(next)); };
  const choose = (day) => { const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`; onChange({ target: { name: "DOB", value: date } }); setOpen(false); };
  const label = new Intl.DateTimeFormat("ar-EG", { month: "long" }).format(new Date(year, month, 1));
  return <div className="auth-field auth-date" ref={wrapper}><span id="dob-label">تاريخ الميلاد</span>
    <button type="button" className="auth-date-trigger" aria-labelledby="dob-label dob-value" aria-expanded={open} onClick={() => setOpen(!open)}><span id="dob-value" dir="ltr">{value || "YYYY-MM-DD"}</span><span aria-hidden="true">▦</span></button>
    {open && <div className="auth-calendar" role="group" aria-label="اختيار تاريخ الميلاد">
      <div className="calendar-head"><button type="button" aria-label="الشهر السابق" onClick={() => move(-1)}>‹</button><strong>{label}</strong><input type="number" aria-label="السنة" min="1900" max={today.getFullYear()} value={yearText} onChange={(event) => setYearText(event.target.value)} onBlur={commitYear} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}/><button type="button" aria-label="الشهر التالي" onClick={() => move(1)} disabled={year === today.getFullYear() && month >= today.getMonth()}>›</button></div>
      <div className="calendar-grid" dir="ltr">{["Su","Mo","Tu","We","Th","Fr","Sa"].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}{Array.from({length:firstDay}, (_, index) => <span key={`blank-${index}`}/>)}{Array.from({length:total}, (_, index) => { const day = index + 1; const date = new Date(year, month, day); const isSelected = value === `${year}-${String(month + 1).padStart(2,"0")}-${String(day).padStart(2,"0")}`; return <button type="button" key={day} className={isSelected ? "selected" : ""} aria-label={`${day} ${label} ${year}`} aria-pressed={isSelected} disabled={date > today} onClick={() => choose(day)}>{day}</button>; })}</div>
    </div>}
  </div>;
}

export default function AuthPage() {
  const initialRegister = window.location.pathname.replace(/\/$/, "") === "/register";
  const [mode, setMode] = useState(initialRegister ? "register" : "login");
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phoneNumber: "", password: "", cPassword: "", DOB: "", gender: "0", otp: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [paymentProof, setPaymentProof] = useState(null);
  const [existingClient, setExistingClient] = useState(false);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const switchMode = (next) => { setMode(next); setError(""); setMessage(""); };

  async function submit(event) {
    event.preventDefault();
    if (mode === "register" && !existingClient && !form.DOB) { setError("من فضلك اختار تاريخ ميلادك."); return; }
    setError(""); setMessage(""); setBusy(true);
    try {
      if (mode === "register") {
        if (existingClient) { await request("signup-existing", { firstName: form.firstName, lastName: form.lastName, email: form.email, phoneNumber: form.phoneNumber, password: form.password }); setMode("verify"); setMessage("بعتنالك كود التفعيل على الإيميل."); return; }
        if (!paymentProof || !["image/jpeg", "image/png"].includes(paymentProof.type) || paymentProof.size > 2 * 1024 * 1024) throw new Error("ارفع صورة تحويل بصيغة JPG أو PNG بحجم لا يزيد عن 2 ميجابايت.");
        const proof = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error("تعذر قراءة صورة التحويل.")); reader.readAsDataURL(paymentProof); });
        await request("signup", { firstName: form.firstName, lastName: form.lastName, email: form.email, phoneNumber: form.phoneNumber, password: form.password, cPassword: form.cPassword, DOB: form.DOB, gender: Number(form.gender), paymentProof: proof });
        setMode("verify"); setMessage("بعتنالك كود التفعيل على الإيميل.");
      } else if (mode === "verify") {
        const result = await request("confirm-email", { email: form.email, otp: form.otp });
        setMode("login"); setMessage(result?.existingClientStatus === "pending" || existingClient ? "تم تأكيد بريدك. طلبك في انتظار موافقة الكوتش؛ يمكنك تسجيل الدخول لمتابعة حالته." : "تم تفعيل حسابك. سجّل دخولك للمتابعة.");
      } else if (mode === "forgot") {
        await request("forgot-password", { email: form.email, password: form.password, cPassword: form.cPassword });
        setMode("reset"); setMessage("لو الإيميل مسجل، هيجيلك كود لاستعادة كلمة المرور.");
      } else if (mode === "reset") {
        await request("reset-password", { email: form.email, otp: form.otp });
        setMode("login"); setMessage("تم تغيير كلمة المرور. سجّل دخولك.");
      } else {
        const tokens = await request("login", { email: form.email, password: form.password });
        if (!tokens?.accessToken || !tokens?.refreshToken) throw new Error("تعذر إكمال تسجيل الدخول. حاول مرة أخرى.");
        sessionStorage.setItem("ziadfit.accessToken", tokens.accessToken);
        sessionStorage.setItem("ziadfit.refreshToken", tokens.refreshToken);
        window.location.assign("/account");
      }
    } catch (err) { setError(err instanceof TypeError ? "تعذر الاتصال بالخادم. تأكد من تشغيله وحاول مرة أخرى." : err.message); }
    finally { setBusy(false); }
  }

  async function resend() {
    setBusy(true); setError(""); setMessage("");
    try { await request("resend-otp", { email: form.email }); setMessage("تم إرسال كود جديد."); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const title = { login: "جاهز ترجع أقوى؟", register: "أول خطوة للتغيير.", verify: "فعّل حسابك.", forgot: "نسيت كلمة المرور؟", reset: "أكد الكود." }[mode];
  return <main className="auth-shell" dir="rtl">
    <header className="auth-header"><a className="logo" href="/" dir="ltr"><span>COACH</span><b>ZI<span>AD</span></b></a><a className="auth-back" href="/">العودة للرئيسية ←</a></header>
    <div className="auth-layout">
      <section className="auth-intro"><div className="auth-kicker">COACH ZIAD / ONLINE COACHING</div><h1>ابدأ رحلتك.<br/><em>وكمّل للأخر.</em></h1><p>تدريب مخصص، متابعة مستمرة، وخطة تناسب هدفك وحياتك.</p><div className="auth-intro-line"><span>01 / YOUR JOURNEY</span><strong>TRAIN HARD.<br/>TRACK EVERYTHING.</strong></div></section>
      <section className="auth-card" aria-labelledby="auth-title">
        {signedIn ? <div className="auth-success"><div className="auth-kicker">✓ &nbsp; تم تسجيل الدخول</div><h2>أهلاً بيك من جديد.</h2><p>تم تسجيل دخولك بنجاح.</p><a className="button full" href="/">العودة للرئيسية ←</a></div> : <>
          <div className="auth-card-top"><span>ZIADFIT / {mode === "register" ? "01" : "02"}</span><span>✳</span></div>
          <h2 id="auth-title">{title}</h2><p className="auth-sub">{mode === "register" ? "املأ بياناتك وابدأ رحلتك مع الكابتن." : mode === "login" ? "سجّل دخولك وكمّل من مكان ما وقفت." : mode === "forgot" ? "اكتب إيميلك وكلمة المرور الجديدة، وهنبعتلك كود التأكيد." : "اكتب الكود المكوّن من 6 أرقام اللي وصلك على الإيميل."}</p>
          {error && <div className="auth-alert error" role="alert">{error}</div>}{message && <div className="auth-alert" role="status">{message}</div>}
          {mode === "register" && <fieldset className="auth-gender"><legend>هل أنت عميل حالي؟</legend><div className="gender-options"><label><input type="radio" checked={!existingClient} onChange={() => setExistingClient(false)}/><span>عميل جديد</span></label><label><input type="radio" checked={existingClient} onChange={() => setExistingClient(true)}/><span>عميل حالي</span></label></div></fieldset>}
          <form className="auth-form" onSubmit={submit}>
            {mode === "register" && <div className="auth-grid"><Field label="الاسم الأول" name="firstName" value={form.firstName} onChange={change} required minLength={3} maxLength={20} autoComplete="given-name"/><Field label="اسم العائلة" name="lastName" value={form.lastName} onChange={change} required minLength={3} maxLength={20} autoComplete="family-name"/></div>}
            {["login", "register", "forgot", "verify", "reset"].includes(mode) && <Field label="البريد الإلكتروني" name="email" type="email" value={form.email} onChange={change} required dir="ltr" placeholder="name@example.com" autoComplete="email"/>}
            {mode === "register" && <><Field label="رقم الهاتف" name="phoneNumber" type="tel" value={form.phoneNumber} onChange={change} required dir="ltr" placeholder="+201012345678" pattern="\+201[0125][0-9]{8}" title="اكتب رقم مصري بصيغة +201012345678"/>{!existingClient && <div className="auth-grid"><DatePicker value={form.DOB} onChange={change}/><fieldset className="auth-field auth-gender"><legend>النوع</legend><div className="gender-options">{[["0","ذكر"],["1","أنثى"]].map(([value,label]) => <label key={value}><input type="radio" name="gender" value={value} checked={form.gender === value} onChange={change}/><span>{label}</span></label>)}</div></fieldset></div>}</>}
            {["login", "register", "forgot"].includes(mode) && <Field label={mode === "forgot" ? "كلمة المرور الجديدة" : "كلمة المرور"} name="password" type="password" value={form.password} onChange={change} required minLength={8} maxLength={mode === "login" ? 72 : 20} dir="ltr" autoComplete={mode === "login" ? "current-password" : "new-password"}/>}
            {((mode === "register" && !existingClient) || mode === "forgot") && <Field label="تأكيد كلمة المرور" name="cPassword" type="password" value={form.cPassword} onChange={change} required minLength={8} maxLength={20} dir="ltr" autoComplete="new-password"/>}
            {mode === "register" && !existingClient && <label className="auth-field payment-upload"><span>صورة إثبات التحويل</span><input type="file" accept="image/jpeg,image/png" required onChange={(event) => setPaymentProof(event.target.files?.[0] || null)}/><small>ارفع صورة واضحة للتحويل بصيغة JPG أو PNG، بحد أقصى 2 ميجابايت.</small></label>}
            {["verify", "reset"].includes(mode) && <Field label={`كود التأكيد — ${form.email}`} name="otp" value={form.otp} onChange={change} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} dir="ltr" placeholder="000000" autoComplete="one-time-code"/>}
            {mode === "login" && <button className="auth-text-link auth-forgot" type="button" onClick={() => switchMode("forgot")}>نسيت كلمة المرور؟</button>}
            <button className="button full auth-submit" type="submit" disabled={busy}>{busy ? "جاري التحميل..." : ({login:"تسجيل الدخول",register:"إنشاء حساب",verify:"تفعيل الحساب",forgot:"إرسال الكود",reset:"تأكيد كلمة المرور"})[mode]} <span>←</span></button>
          </form>
          {mode === "verify" && <button className="auth-text-link auth-resend" type="button" onClick={resend} disabled={busy}>إعادة إرسال الكود</button>}
          {mode === "login" && <button className="auth-text-link auth-resend" type="button" onClick={() => switchMode("verify")}>حسابك غير مفعّل؟ أدخل كود التفعيل</button>}
          <div className="auth-switch">{mode === "login" ? <>لسه معندكش حساب؟ <button type="button" onClick={() => switchMode("register")}>ابدأ دلوقتي</button></> : <>عندك حساب بالفعل؟ <button type="button" onClick={() => switchMode("login")}>سجّل دخولك</button></>}</div>
        </>}
      </section>
    </div><footer className="auth-footer"><span>© COACH ZIAD</span><span>TRAIN HARD. TRACK EVERYTHING.</span></footer>
  </main>;
}
