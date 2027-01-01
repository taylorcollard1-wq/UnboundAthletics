import { useEffect, useState } from "react";
import { LifeBuoy, Star, MessageSquareText, Send, CheckCircle2 } from "lucide-react";
import { supabase } from "../lib/supabase.js";

function StarRating({ value, onChange, label }) {
  return <div className="feedback-stars" role="radiogroup" aria-label={label}>
    {[1,2,3,4,5].map(star=><button key={star} type="button" role="radio" aria-checked={value===star} aria-label={star+" out of 5 stars"} className={star<=value?"selected":""} onClick={()=>onChange(star)}><Star size={25} fill={star<=value?"currentColor":"none"}/></button>)}
    <span>{value ? value+" / 5" : "Choose a rating"}</span>
  </div>;
}

export default function MemberSupportFeedback() {
  const [category,setCategory]=useState("general");
  const [subject,setSubject]=useState("");
  const [message,setMessage]=useState("");
  const [clientRating,setClientRating]=useState(0);
  const [clientComment,setClientComment]=useState("");
  const [publicConsent,setPublicConsent]=useState(false);
  const [appRating,setAppRating]=useState(0);
  const [appComment,setAppComment]=useState("");
  const [busy,setBusy]=useState("");
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [history,setHistory]=useState({support:[],client:[],app:[],published:[]});

  async function loadHistory() {
    const [support,client,app,publishedClient,publishedApp]=await Promise.all([
      supabase.from("member_support_requests").select("id,subject,status,created_at").order("created_at",{ascending:false}).limit(5),
      supabase.from("member_client_reviews").select("id,rating,comment,created_at,is_approved,published_to_members").order("created_at",{ascending:false}).limit(5),
      supabase.from("member_app_reviews").select("id,rating,comment,created_at,is_approved,published_to_members").order("created_at",{ascending:false}).limit(5),
      supabase.from("member_client_reviews").select("id,rating,comment,created_at").eq("is_approved",true).eq("published_to_members",true).order("created_at",{ascending:false}).limit(30),
      supabase.from("member_app_reviews").select("id,rating,comment,created_at").eq("is_approved",true).eq("published_to_members",true).order("created_at",{ascending:false}).limit(30)
    ]);
    if(!support.error&&!client.error&&!app.error&&!publishedClient.error&&!publishedApp.error) {
      const published=[
        ...(publishedClient.data||[]).map(x=>({...x,kind:"CLIENT REVIEW"})),
        ...(publishedApp.data||[]).map(x=>({...x,kind:"APP REVIEW"}))
      ].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
      setHistory({support:support.data||[],client:client.data||[],app:app.data||[],published});
    }
  }
  useEffect(()=>{loadHistory();},[]);

  async function submit(kind,event) {
    event.preventDefault();
    if(busy) return;
    setBusy(kind);setError("");setNotice("");
    try {
      let table,payload,success;
      if(kind==="support") {
        table="member_support_requests";
        payload={category,subject:subject.trim(),message:message.trim()};
        success="Your support request has been sent to the Unbound team.";
      } else if(kind==="client") {
        if(!clientRating) throw new Error("Choose a star rating first.");
        table="member_client_reviews";
        payload={rating:clientRating,comment:clientComment.trim(),allow_public_display:publicConsent};
        success="Your coaching review has been submitted. Thank you.";
      } else {
        if(!appRating) throw new Error("Choose a star rating first.");
        table="member_app_reviews";
        payload={rating:appRating,comment:appComment.trim()};
        success="Your app review has been submitted. Thank you.";
      }
      const {error:saveError}=await supabase.from(table).insert(payload);
      if(saveError) throw saveError;
      if(kind==="support"){setSubject("");setMessage("");setCategory("general");}
      if(kind==="client"){setClientRating(0);setClientComment("");setPublicConsent(false);}
      if(kind==="app"){setAppRating(0);setAppComment("");}
      setNotice(success);
      await loadHistory();
    } catch(e) {setError(e?.message||"We couldn't submit that. Please try again.");}
    finally {setBusy("");}
  }

  return <div className="member-support-feedback">
    <section className="support-feedback-intro"><p className="eyebrow">WE'RE LISTENING / UNBOUND ATHLETICS</p><h3>NEED A HAND? <em>HAVE A SAY.</em></h3><p>Get help, share your coaching experience, or tell us how the app is working for you. Your feedback helps us make Unbound better.</p></section>
    {error&&<p className="form-error">{error}</p>}{notice&&<p className="form-success"><CheckCircle2 size={16}/>{notice}</p>}
    <section className="receipt-section support-feedback-section">
      <div className="receipt-section-title"><LifeBuoy/><div><h4>CONTACT SUPPORT</h4><p>Questions, account trouble, billing, or technical issues.</p></div></div>
      <form className="receipt-form" onSubmit={e=>submit("support",e)}>
        <label>What do you need help with?<select value={category} onChange={e=>setCategory(e.target.value)}><option value="general">General question</option><option value="account">Account or sign-in</option><option value="billing">Membership or billing</option><option value="technical">App issue or bug</option><option value="coaching">Coaching support</option></select></label>
        <label>Subject<input required minLength={3} maxLength={120} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="A short description"/></label>
        <label>How can we help?<textarea required minLength={10} maxLength={5000} rows={4} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us what's going on..."/></label>
        <button className="button-primary" disabled={!!busy}>{busy==="support"?"SENDING...":"SEND TO SUPPORT"} <Send size={15}/></button>
      </form>
      {history.support.length>0&&<div className="support-feedback-history"><h5>RECENT SUPPORT REQUESTS</h5>{history.support.map(item=><p key={item.id}><b>{item.subject}</b><span>{item.status.replace("_"," ").toUpperCase()} · {new Date(item.created_at).toLocaleDateString()}</span></p>)}</div>}
    </section>

    <section className="receipt-section support-feedback-section">
      <div className="receipt-section-title"><MessageSquareText/><div><h4>REVIEW YOUR COACHING</h4><p>Tell us about your experience as a client.</p></div></div>
      <form className="receipt-form" onSubmit={e=>submit("client",e)}>
        <label>How would you rate your coaching experience?</label><StarRating value={clientRating} onChange={setClientRating} label="Coaching experience rating"/>
        <label>Your comments<textarea required minLength={3} maxLength={3000} rows={4} value={clientComment} onChange={e=>setClientComment(e.target.value)} placeholder="What worked well? What could be better?"/></label>
        <label className="support-feedback-consent"><input type="checkbox" checked={publicConsent} onChange={e=>setPublicConsent(e.target.checked)}/>I give Unbound Athletics permission to feature this review publicly. My review stays private unless I check this box.</label>
        <button className="button-primary" disabled={!!busy}>{busy==="client"?"SUBMITTING...":"SUBMIT CLIENT REVIEW"} <Star size={15}/></button>
      </form>
      {history.client.length>0&&<div className="support-feedback-history"><h5>YOUR RECENT CLIENT REVIEWS</h5>{history.client.map(item=><p key={item.id}><b>{"★".repeat(item.rating)}{"☆".repeat(5-item.rating)}</b><span>{new Date(item.created_at).toLocaleDateString()} · {item.is_approved?"APPROVED":"AWAITING APPROVAL"}{item.published_to_members?" · SHARED WITH MEMBERS":""}</span><small>{item.comment}</small></p>)}</div>}
    </section>

    {history.published.length>0&&<section className="receipt-section support-feedback-section"><div className="receipt-section-title"><MessageSquareText/><div><h4>MEMBER REVIEWS</h4><p>Reviews approved and shared by Unbound Athletics.</p></div></div><div className="support-feedback-history">{history.published.map(item=><p key={item.kind+"-"+item.id}><b>{item.kind} · {"★".repeat(item.rating)}{"☆".repeat(5-item.rating)}</b><span>{new Date(item.created_at).toLocaleDateString()}</span><small>{item.comment}</small></p>)}</div></section>}
    <section className="receipt-section support-feedback-section">
      <div className="receipt-section-title"><Star/><div><h4>REVIEW THE APP</h4><p>Rate the Unbound Athletics app itself.</p></div></div>
      <form className="receipt-form" onSubmit={e=>submit("app",e)}>
        <label>How would you rate the app?</label><StarRating value={appRating} onChange={setAppRating} label="App rating"/>
        <label>Your comments<textarea required minLength={3} maxLength={3000} rows={4} value={appComment} onChange={e=>setAppComment(e.target.value)} placeholder="Tell us what you like or what needs work..."/></label>
        <button className="button-primary" disabled={!!busy}>{busy==="app"?"SUBMITTING...":"SUBMIT APP REVIEW"} <Star size={15}/></button>
      </form>
      {history.app.length>0&&<div className="support-feedback-history"><h5>YOUR RECENT APP REVIEWS</h5>{history.app.map(item=><p key={item.id}><b>{"★".repeat(item.rating)}{"☆".repeat(5-item.rating)}</b><span>{new Date(item.created_at).toLocaleDateString()} · {item.is_approved?"APPROVED":"AWAITING APPROVAL"}{item.published_to_members?" · SHARED WITH MEMBERS":""}</span><small>{item.comment}</small></p>)}</div>}
    </section>
  </div>;
}
