import React, { useEffect, useId, useState } from "react";
import { clearClientSession, clientRequest, isClientAuthError } from "./client-session";
import "./client-account.css";
import ClientWorkout from "./ClientWorkout";
import ClientProgress from "./ClientProgress";
import ClientCheckIns from "./ClientCheckIns";
import ClientProfile from "./ClientProfile";
import ClientWeekSelector from "./ClientWeekSelector";
import TrainingGuide from "./TrainingGuide";

const questions = [
  ["primaryGoal", "هدفك الأساسي", "text"], ["secondaryGoal", "هدف إضافي (اختياري)", "text"],
  ["heightCm", "الطول بالسنتيمتر", "number", 1, 300], ["weightKg", "الوزن بالكيلوجرام", "number", 1, 1000],
  ["bodyFatPercentage", "نسبة الدهون (اختياري)", "number", 0, 100], ["energyLevel", "مستوى الطاقة من 1 إلى 10", "number", 1, 10],
  ["stress", "كيف تصف مستوى التوتر؟", "text"], ["smoking", "هل تدخن؟", "text"], ["medicalHistory", "التاريخ الطبي", "text"],
  ["trainingExp", "خبرتك في التدريب", "text"], ["trainingDaysPerWeek", "أيام التدريب المتاحة أسبوعياً", "number", 0, 7],
  ["sessionDurationMinutes", "مدة الحصة بالدقائق", "number", 1, 1440], ["availableEquipment", "المعدات المتاحة", "text"],
  ["injuriesOrRestrictions", "الإصابات أو القيود", "text"], ["sleepHours", "ساعات النوم يومياً", "number", 0, 24], ["preferredPlan", "نوع الخطة المفضل", "text"],
];
const optional = new Set(["secondaryGoal", "bodyFatPercentage"]);
const integers = new Set(["energyLevel", "trainingDaysPerWeek"]);
const initial = Object.fromEntries(questions.map(([name]) => [name, ""]));
const safeVideo = (value) => { try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) ? url.href : null; } catch { return null; } };

function ExerciseInstructions({ text }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className="exercise-instructions"><button className="exercise-instructions-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>تعليمات التمرين <span aria-hidden="true" className={open ? "is-open" : ""}>⌄</span></button><div id={id} className={`exercise-instructions-content${open ? " is-open" : ""}`} inert={!open}><div><p dir="auto">{text}</p></div></div></div>;
}

export default function ClientAccount() {
  const [profile, setProfile] = useState(null);
  const [questionnaire, setQuestionnaire] = useState(undefined);
  const [plan, setPlan] = useState(null);
  const [planWeek, setPlanWeek] = useState(1);
  const [planError, setPlanError] = useState("");
  const [subscription, setSubscription] = useState(null);
  const [subscriptionError, setSubscriptionError] = useState(false);
  const [answers, setAnswers] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [workoutRevision, setWorkoutRevision] = useState(0);
  const [activeTab, setActiveTab] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(""); setPlanError(""); setSubscriptionError(false);
      try {
        const current = await clientRequest("/auth/me");
        if (current.role !== 0) { clearClientSession(); if (active) setError("هذه الصفحة مخصصة لحسابات العملاء."); return; }
        if (current.existingClientStatus && current.existingClientStatus !== "approved") { if (active) setProfile(current); return; }
        const data = await clientRequest("/questionnaire/mine");
        if (!active) return;
        setProfile(current); setQuestionnaire(data.questionnaire);
        try { const result = await clientRequest("/training-plans/mine?page=1&limit=1"); if (active) setPlan(result.data[0] || null); }
        catch (err) { if (isClientAuthError(err)) throw err; if (active) setPlanError("تعذر تحميل الخطة. حاول مرة أخرى."); }
        try { const result = await clientRequest("/subscription/me"); if (active) setSubscription(result); }
        catch (err) { if (isClientAuthError(err)) throw err; if (active) setSubscriptionError(true); }
      } catch (err) {
        if (!active) return;
        if (isClientAuthError(err)) { clearClientSession(); window.location.replace("/login"); return; }
        setError("تعذر تحميل بيانات حسابك. تأكد من الاتصال وحاول مرة أخرى.");
      } finally { if (active) setLoading(false); }
    }
    load(); return () => { active = false; };
  }, [attempt]);

  async function submit(event) {
    event.preventDefault(); setError("");
    const data = {};
    for (const [name, , type] of questions) {
      const value = answers[name].trim();
      if (!value) { if (optional.has(name)) continue; setError("من فضلك أكمل جميع الأسئلة المطلوبة."); return; }
      const parsed = type === "number" ? Number(value) : value;
      if (type === "number" && (!Number.isFinite(parsed) || (integers.has(name) && !Number.isInteger(parsed)))) { setError("تأكد من إدخال أرقام صحيحة."); return; }
      data[name] = parsed;
    }
    setBusy(true);
    try { await clientRequest("/questionnaire/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: data }) }); setAttempt((value) => value + 1); }
    catch (err) {
      if (isClientAuthError(err)) { clearClientSession(); window.location.replace("/login"); }
      else if (err.status === 409) setAttempt((value) => value + 1);
      else setError(err instanceof TypeError ? "تعذر الاتصال بالخادم. حاول مرة أخرى." : err.message || "تعذر إرسال الاستبيان.");
    } finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true); setError("");
    try { await clientRequest("/auth/logout", { method: "POST" }); clearClientSession(); window.location.replace("/login"); }
    catch (err) { if (isClientAuthError(err)) { clearClientSession(); window.location.replace("/login"); } else { setError("تعذر تسجيل الخروج. حاول مرة أخرى."); setBusy(false); } }
  }

  const selectedTab = activeTab ?? ((plan || questionnaire?.status === "accepted") ? "plan" : questionnaire ? "progress" : "profile");
  const statusText = { pending: ["تم استلام استبيانك", "طلبك في انتظار مراجعة الكوتش."], reviewed: ["تمت مراجعة استبيانك", "الكوتش هيكون على تواصل معاك قبل تفعيل الاشتراك."], accepted: ["تم قبول استبيانك", "خطتك التدريبية تظهر هنا عند إضافتها."] };
  return <main className="client-account" dir="rtl"><header className="client-account-header"><a className="logo" href="/" dir="ltr"><b>ZIAD<span>FIT</span></b></a><button type="button" onClick={logout} disabled={busy || loading}>تسجيل الخروج ←</button></header><div className="client-account-content">
    {loading ? <p className="client-account-state" role="status">جاري تحميل حسابك...</p> : !profile ? <div className="client-account-card"><p role="alert">{error}</p><button className="button" type="button" onClick={() => setAttempt((value) => value + 1)}>حاول مرة أخرى</button><a href="/login">تسجيل الدخول</a></div> : profile.existingClientStatus && profile.existingClientStatus !== "approved" ? <section className="client-account-card"><h2>{profile.existingClientStatus === "rejected" ? "لم تتم الموافقة على الطلب" : "طلبك في انتظار موافقة الكوتش"}</h2><p>{profile.existingClientStatus === "rejected" ? "تواصل مع الكوتش لمزيد من التفاصيل." : "تم تأكيد بريدك الإلكتروني، وسيتم إعلامك بنتيجة المراجعة عبر البريد."}</p><button className="client-account-refresh" type="button" onClick={() => setAttempt((value) => value + 1)}>تحديث الحالة ↻</button></section> : <>
      <div className="client-account-heading"><span>حساب العميل</span><h1>أهلاً يا {profile.firstName}.</h1><p>تابع طلبك وخطتك مع الكوتش من هنا.</p></div>
      {error && <div className="client-account-error" role="alert">{error}</div>}
      {profile.accountStatus === 1 && <div className="client-account-notice">حسابك موقوف حالياً. تقدر تشوف خطتك السابقة، وتواصل مع الكوتش لمزيد من التفاصيل.</div>}
      <section id="client-subscription" className="client-account-card subscription-card">
        <div className="subscription-heading"><div><span className="client-account-kicker">اشتراكك</span><h2>حالة الاشتراك</h2></div>
          {subscription && !subscriptionError && <span className={`subscription-status ${subscription.status === "active" ? "is-active" : ""}`}>{({ active: "اشتراكك نشط", expired: "انتهى اشتراكك", none: "لا يوجد اشتراك نشط بعد" })[subscription.status] || "حالة الاشتراك غير متاحة"}</span>}
        </div>
        {subscriptionError ? <><p role="alert">تعذر تحميل الاشتراك.</p><button type="button" className="client-account-refresh" onClick={() => setAttempt((value) => value + 1)}>حاول مرة أخرى</button></> : !subscription ? <p role="status">جاري التحميل...</p> : <>
          {(subscription.startAt || subscription.endAt) && <div className="subscription-dates">{subscription.startAt && <div><span>تاريخ البداية</span><strong dir="ltr">{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Africa/Cairo" }).format(new Date(subscription.startAt))}</strong></div>}{subscription.endAt && <div><span>تاريخ النهاية</span><strong dir="ltr">{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Africa/Cairo" }).format(new Date(subscription.endAt))}</strong></div>}</div>}
          {subscription.status !== "active" && <p className="subscription-help">تواصل مع الكوتش لتفعيل أو تجديد اشتراكك.</p>}
        </>}
      </section>
      {questionnaire ? !plan && <section className="client-account-card"><span className="client-account-kicker">حالة الطلب</span><h2>{statusText[questionnaire.status]?.[0] || "حالة الطلب"}</h2><p>{statusText[questionnaire.status]?.[1] || "تواصل مع الكوتش لمعرفة حالة طلبك."}</p><button className="client-account-refresh" type="button" onClick={() => setAttempt((value) => value + 1)}>تحديث الحالة ↻</button></section> : profile.existingClientStatus !== "approved" && profile.accountStatus !== 1 && <section className="client-account-card"><span className="client-account-kicker">خطوتك الأولى</span><h2>احكيلنا عنك</h2><p>إجاباتك بتساعد الكوتش يجهز خطة تناسبك. لو السؤال لا ينطبق عليك، اكتب «لا يوجد».</p><form className="client-questionnaire" onSubmit={submit}>{questions.map(([name, label, type, min, max]) => <label key={name}><span>{label}{!optional.has(name) && " *"}</span><input type={type} value={answers[name]} onChange={(event) => setAnswers((current) => ({ ...current, [name]: event.target.value }))} min={min} max={max} step={type === "number" ? (integers.has(name) ? "1" : "any") : undefined} required={!optional.has(name)} maxLength={type === "text" ? 1000 : undefined} dir={type === "number" ? "ltr" : undefined}/></label>)}<button className="button" type="submit" disabled={busy}>{busy ? "جاري الإرسال..." : "إرسال الاستبيان ←"}</button></form></section>}
      <div className="client-account-nav" role="tablist" aria-label="أقسام الحساب">{[
        ...((plan || questionnaire?.status === "accepted") ? [["plan", "خطتي"]] : []),
        ...((questionnaire || plan) ? [["progress", "تقدمي"], ["history", "السجل"], ["checkins", "تحديثاتي"]] : []),
        ["guide", "دليل التدريب"], ["profile", "حسابي"],
      ].map(([tab, label]) => <button key={tab} type="button" role="tab" id={`client-tab-${tab}`} aria-selected={selectedTab === tab} aria-controls={`client-panel-${tab}`} tabIndex={selectedTab === tab ? 0 : -1} onClick={() => setActiveTab(tab)} onKeyDown={(event) => {
        const tabs = Array.from(event.currentTarget.parentElement.querySelectorAll('[role="tab"]'));
        const index = tabs.indexOf(event.currentTarget);
        let next;
        if (event.key === "ArrowLeft") next = (index + 1) % tabs.length;
        else if (event.key === "ArrowRight") next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        else return;
        event.preventDefault(); tabs[next].focus(); tabs[next].click();
      }}>{label}</button>)}</div>
      <div role="tabpanel" id="client-panel-plan" aria-labelledby="client-tab-plan" hidden={selectedTab !== "plan"}>
      {(questionnaire?.status === "accepted" || plan || profile.accountStatus === 1) && <section id="client-plan" className="client-account-card"><span className="client-account-kicker">رحلتك</span><h2>خطتك التدريبية</h2>{planError ? <><p role="alert">{planError}</p><button className="client-account-refresh" type="button" onClick={() => setAttempt((value) => value + 1)}>إعادة المحاولة</button></> : !plan ? <p>لا توجد خطة متاحة حالياً.</p> : <><h3>{plan.title}</h3><ClientWeekSelector value={planWeek} onChange={setPlanWeek}/>{plan.weekGoals?.[planWeek - 1] && <p>هدف الأسبوع: {plan.weekGoals[planWeek - 1]}</p>}{plan.days.filter((day) => (day.weekNumber || 1) === planWeek).length ? <div className="client-plan-grid">{plan.days.filter((day) => (day.weekNumber || 1) === planWeek).map((day) => <div className="client-plan-day" key={day.name}><h4>{day.name}</h4>{day.exercises.map((exercise, index) => <div className="client-plan-exercise" key={`${exercise.exerciseName}-${index}`}><div><strong dir="auto">{exercise.exerciseName || "تمرين غير متاح"}</strong>{exercise.exerciseDetails?.muscleGroup && <span dir="auto">{exercise.exerciseDetails.muscleGroup}</span>}{exercise.exerciseDetails?.equipment && <span dir="auto">{exercise.exerciseDetails.equipment}</span>}{exercise.exerciseDetails?.instructions && <ExerciseInstructions text={exercise.exerciseDetails.instructions}/>}<span>{exercise.sets} مجموعات × {exercise.repsGuidance || exercise.reps} تكرار</span>{exercise.rir && <span>RIR: {exercise.rir}</span>}{exercise.warmupSets && <span>التسخين: {exercise.warmupSets}</span>}{exercise.restGuidance && <span>الراحة: {exercise.restGuidance}</span>}{exercise.notes && <p dir="auto">{exercise.notes}</p>}</div>{safeVideo(exercise.exerciseDetails?.videoUrl) && <a href={safeVideo(exercise.exerciseDetails.videoUrl)} target="_blank" rel="noopener noreferrer">الفيديو ↗</a>}</div>)}</div>)}</div> : <p>لم تُضف أيام للخطة بعد.</p>}</>}</section>}
      {profile.accountStatus !== 1 && (plan || subscriptionError) && <ClientWorkout plan={plan ? { ...plan, days: plan.days.filter((day) => (day.weekNumber || 1) === planWeek) } : plan} weekNumber={planWeek} subscription={subscription} subscriptionError={subscriptionError} onComplete={() => setWorkoutRevision((value) => value + 1)} onRetry={() => setAttempt((value) => value + 1)}/>}
      </div>
      {(questionnaire || plan) && <ClientProgress plan={plan} workoutRevision={workoutRevision} activeTab={selectedTab}/>}
      <div role="tabpanel" id="client-panel-checkins" aria-labelledby="client-tab-checkins" hidden={selectedTab !== "checkins"}>
      {(questionnaire || plan) && <ClientCheckIns canSubmit={profile.accountStatus !== 1 && subscription?.status === "active"}/>}
      </div>
      <div role="tabpanel" id="client-panel-guide" aria-labelledby="client-tab-guide" hidden={selectedTab !== "guide"}><TrainingGuide/></div>
      <div role="tabpanel" id="client-panel-profile" aria-labelledby="client-tab-profile" hidden={selectedTab !== "profile"}>
      <ClientProfile profile={profile} onUpdated={() => setAttempt((value) => value + 1)}/>
      </div>
    </>}
  </div></main>;
}
