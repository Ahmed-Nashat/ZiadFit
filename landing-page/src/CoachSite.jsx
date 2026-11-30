import React, { useEffect, useState } from "react";
import { fallback } from "./content";
import { coachRequest } from "./coach-session";
import "./coach-site.css";

const initial = () => ({ phone: fallback.phone, paymentNumber: fallback.paymentNumber, transformations: structuredClone(fallback.transformations), certificates: structuredClone(fallback.certificates), plans: structuredClone(fallback.plans) });
async function imageData(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) throw Error("اختر صورة JPG أو PNG أو WebP بحجم لا يزيد عن 10 ميجابايت.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let value = canvas.toDataURL("image/webp", .8);
    if (value.length > 180000) value = canvas.toDataURL("image/webp", .48);
    if (value.length > 180000) throw Error("الصورة كبيرة بعد الضغط، اختر صورة أصغر.");
    return value;
  } finally { bitmap.close(); }
}
export default function CoachSite() {
  const [content, setContent] = useState(null), [message, setMessage] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  useEffect(() => { let active = true; fetch(`${import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "/api")}/public/site`, { cache: "no-store" }).then(r => { if (!r.ok) throw Error(); return r.json(); }).then(result => { if (active) setContent(result.published ? result.content : initial()); }).catch(() => { if (active) setError("تعذر تحميل البيانات. حدّث الصفحة وحاول مرة أخرى."); }); return () => { active = false; }; }, []);
  function field(key, value) { setContent(old => ({ ...old, [key]: value })); setMessage(""); }
  function update(list, index, key, value) { setContent(old => ({ ...old, [list]: old[list].map((item, i) => i === index ? { ...item, [key]: value } : item) })); setMessage(""); }
  function remove(list, index) { field(list, content[list].filter((_, i) => i !== index)); }
  async function upload(list, index, key, file) { if (!file) return; try { setUploading(true); setError(""); const image = await imageData(file); update(list, index, key, image); } catch (e) { setError(e.message || "تعذر تحميل الصورة."); } finally { setUploading(false); } }
  async function save(event) { event.preventDefault(); setError(""); setMessage("");
    if (content.transformations.some(x => !x.before || !x.after) || content.certificates.some(x => !x.image)) return setError("أضف الصور المطلوبة قبل الحفظ.");
    if (content.plans.some(p => p.offerPrice !== null && p.offerPrice >= p.price)) return setError("يجب أن يكون سعر العرض أقل من السعر الأصلي.");
    if (JSON.stringify(content).length > 2800000) return setError("إجمالي الصور كبير جداً، احذف بعض الصور أو استخدم صوراً أصغر.");
    setBusy(true); try { await coachRequest("/site-management", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(content) }); setMessage("تم نشر التغييرات على الصفحة الرئيسية."); } catch (e) { setError(e.message || "تعذر حفظ التغييرات."); } finally { setBusy(false); }
  }
  if (!content) return <section className="coach-site"><h1>إدارة الصفحة الرئيسية</h1><p role="status">{error || "جاري تحميل البيانات..."}</p></section>;
  return <section className="coach-site" dir="rtl"><div className="requests-heading"><div><span className="overview-eyebrow">محتوى الموقع</span><h1>إدارة الصفحة الرئيسية</h1><p>عدّل المحتوى ثم اضغط نشر التغييرات ليظهر للزوار.</p></div></div><form onSubmit={save}>
    <div className="site-card"><h2>أرقام التواصل والدفع</h2><div className="site-fields"><label>رقم التواصل وواتساب <input value={content.phone} dir="ltr" pattern="20[0-9]{10}" required onChange={e => field("phone", e.target.value)} /><small>بصيغة 201xxxxxxxxx</small></label><label>رقم التحويل <input value={content.paymentNumber} dir="ltr" pattern="01[0-9]{9}" required onChange={e => field("paymentNumber", e.target.value)} /></label></div></div>
    <div className="site-card"><h2>الأسعار والعروض</h2><p>اترك سعر العرض فارغاً لإيقافه.</p><div className="site-items">{content.plans.map((plan, i) => <div className="site-item" key={i}><h3>{plan.label}</h3><div className="site-fields"><label>السعر الأصلي <input type="number" min="0" max="1000000" required value={plan.price} onChange={e => update("plans", i, "price", Number(e.target.value))} /></label><label>سعر العرض <input type="number" min="0" max="1000000" value={plan.offerPrice ?? ""} onChange={e => update("plans", i, "offerPrice", e.target.value === "" ? null : Number(e.target.value))} /></label></div></div>)}</div></div>
    <div className="site-card"><h2>صور تحولات العملاء</h2><p>أضف صورة قبل وصورة بعد لكل عميل.</p><div className="site-items">{content.transformations.map((item, i) => <div className="site-item" key={i}><label>عنوان التحول <input required maxLength={80} value={item.label} onChange={e => update("transformations", i, "label", e.target.value)} /></label><div className="site-fields">{[["before", "قبل"], ["after", "بعد"]].map(([key, label]) => <label key={key}>صورة {label}{item[key] && <img src={item[key]} alt={`صورة ${label}`} />}<input type="file" disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={e => upload("transformations", i, key, e.target.files[0])}/></label>)}</div><button className="site-remove" type="button" disabled={uploading} onClick={() => remove("transformations", i)}>حذف التحول</button></div>)}</div><button className="site-add" type="button" disabled={content.transformations.length >= 8} onClick={() => field("transformations", [...content.transformations, { label: "تحول جديد", before: "", after: "" }])}>+ إضافة تحول</button></div>
    <div className="site-card"><h2>الشهادات</h2><div className="site-items">{content.certificates.map((item, i) => <div className="site-item" key={i}><div className="site-fields"><label>اسم الشهادة <input required maxLength={120} value={item.title} onChange={e => update("certificates", i, "title", e.target.value)} /></label><label>الجهة المانحة <input maxLength={160} value={item.issuer} onChange={e => update("certificates", i, "issuer", e.target.value)} /></label><label>صورة الشهادة {item.image && <img src={item.image} alt={item.title} />}<input type="file" disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={e => upload("certificates", i, "image", e.target.files[0])}/></label></div><button className="site-remove" type="button" disabled={uploading} onClick={() => remove("certificates", i)}>حذف الشهادة</button></div>)}</div><button className="site-add" type="button" disabled={content.certificates.length >= 8} onClick={() => field("certificates", [...content.certificates, { title: "", issuer: "", image: "" }])}>+ إضافة شهادة</button></div>
    {error && <p className="coach-error" role="alert">{error}</p>}{message && <p className="site-success" role="status">{message}</p>}<button type="submit" className="button" disabled={busy || uploading}>{uploading ? "جاري تجهيز الصورة..." : busy ? "جاري النشر..." : "نشر التغييرات"}</button>
  </form></section>;
}
