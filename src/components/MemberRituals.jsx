import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { Bell, Plus, Check, Pause, Play, Trash2, RefreshCw, Clock3, Flame, CalendarDays } from "lucide-react";

const days = [{v:0,l:"SUN"},{v:1,l:"MON"},{v:2,l:"TUE"},{v:3,l:"WED"},{v:4,l:"THU"},{v:5,l:"FRI"},{v:6,l:"SAT"}];
const categories = [{v:"movement",l:"Movement"},{v:"nutrition",l:"Nutrition"},{v:"hydration",l:"Hydration"},{v:"recovery",l:"Recovery"},{v:"supplements",l:"Supplements"},{v:"mindset",l:"Mindset"},{v:"personal",l:"Personal"}];
const VAPID_PUBLIC_KEY = "BA4MUvPmomrPG3ajXuVSOELNOoLSJL-zcnuilmranvjIl1lG4lDMLIXOsCAtnqUZkUrRhQEO_HZNwbSpN4xL2CU";
const urlBase64ToUint8Array = (value) => { const padding = "=".repeat((4 - value.length % 4) % 4); const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...raw].map(ch => ch.charCodeAt(0))); };
const localDate = () => { const d=new Date(); return new Intl.DateTimeFormat("en-CA",{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).format(d); };

export default function MemberRituals() {
  const [rituals,setRituals]=useState([]);
  const [reminders,setReminders]=useState({});
  const [completed,setCompleted]=useState([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [pushStatus,setPushStatus]=useState("checking");
  const [pushBusy,setPushBusy]=useState(false);
  const [showForm,setShowForm]=useState(false);
  const [title,setTitle]=useState("");
  const [notes,setNotes]=useState("");
  const [category,setCategory]=useState("personal");
  const [schedule,setSchedule]=useState("daily");
  const [weekdays,setWeekdays]=useState([1,2,3,4,5]);
  const [times,setTimes]=useState(["08:00"]);
  const [reminderMessage,setReminderMessage]=useState("A little progress still counts. Make time for yourself.");
  const today=localDate();

  async function load(){
    setLoading(true);setError("");
    try{
      const {data:rs,error:re}=await supabase.from("member_rituals").select("*").order("created_at",{ascending:false});
      if(re)throw re;
      const ids=(rs||[]).map(r=>r.id);
      let rem=[],done=[];
      if(ids.length){
        const [rr,cc]=await Promise.all([
          supabase.from("member_ritual_reminders").select("*").in("ritual_id",ids).order("reminder_time"),
          supabase.from("member_ritual_completions").select("*").in("ritual_id",ids).gte("completed_on",today.slice(0,4)+"-01-01")
        ]);
        if(rr.error)throw rr.error;if(cc.error)throw cc.error;rem=rr.data||[];done=cc.data||[];
      }
      setRituals(rs||[]);setCompleted(done);
      setReminders(rem.reduce((a,r)=>({...a,[r.ritual_id]:[...(a[r.ritual_id]||[]),r]}),{}));
    }catch(e){setError(e.message||"Could not load your rituals.");}finally{setLoading(false);}
  }
  useEffect(()=>{load(); if(!("serviceWorker" in navigator)||!("PushManager" in window)){setPushStatus("unsupported");return;} navigator.serviceWorker.ready.then(reg=>reg.pushManager.getSubscription()).then(sub=>setPushStatus(sub?"enabled":"disabled")).catch(()=>setPushStatus("unsupported"));},[]);
  const doneToday=new Set(completed.filter(c=>c.completed_on===today).map(c=>c.ritual_id));
  const active=rituals.filter(r=>r.is_active);
  const weekStart=(()=>{const d=new Date(today+"T12:00:00");d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10);})();
  const weekDone=completed.filter(c=>c.completed_on>=weekStart).length;
  const streak=useMemo(()=>{let n=0;const byDay=new Set(completed.map(c=>c.completed_on));const d=new Date(today+"T12:00:00");while(byDay.has(d.toISOString().slice(0,10))){n++;d.setDate(d.getDate()-1);}return n;},[completed,today]);

  async function enablePush(){setPushBusy(true);setError("");setNotice("");try{if(!("Notification" in window)||!("serviceWorker" in navigator))throw new Error("This browser does not support phone notifications.");const permission=await Notification.requestPermission();if(permission!=="granted")throw new Error("Notifications are blocked. Allow them in your browser settings and try again.");const registration=await navigator.serviceWorker.ready;let subscription=await registration.pushManager.getSubscription();if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user)throw new Error("Please sign in again.");const json=subscription.toJSON();const {error:saveError}=await supabase.from("member_push_subscriptions").upsert({user_id:user.id,endpoint:json.endpoint,p256dh:json.keys?.p256dh,auth_key:json.keys?.auth,user_agent:navigator.userAgent,is_active:true,updated_at:new Date().toISOString()},{onConflict:"user_id,endpoint"});if(saveError)throw saveError;setPushStatus("enabled");setNotice("Phone reminders are enabled on this device.");}catch(e){setError(e.message||"Could not enable notifications.");}finally{setPushBusy(false);}}

  async function saveRitual(e){
    e.preventDefault();if(!title.trim())return;setSaving(true);setError("");setNotice("");
    try{
      const {data:{user},error:ue}=await supabase.auth.getUser();if(ue)throw ue;if(!user)throw new Error("Please sign in again.");
      const {data:r,error:re}=await supabase.from("member_rituals").insert({user_id:user.id,title:title.trim(),notes:notes.trim(),category,schedule_type:schedule,weekdays:schedule==="daily"?[0,1,2,3,4,5,6]:weekdays}).select().single();if(re)throw re;
      const unique=[...new Set(times.filter(Boolean))];
      if(unique.length){const {error:rr}=await supabase.from("member_ritual_reminders").insert(unique.map(reminder_time=>({ritual_id:r.id,user_id:user.id,reminder_time:reminder_time+":00",timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Chicago",message:reminderMessage.trim()})));if(rr)throw rr;}
      setTitle("");setNotes("");setShowForm(false);setTimes(["08:00"]);setNotice("Your ritual has been created.");await load();
    }catch(e){setError(e.message||"Could not save this ritual.");}finally{setSaving(false);}
  }
  async function toggleComplete(r){
    setError("");setNotice("");
    if(doneToday.has(r.id)){
      const row=completed.find(c=>c.ritual_id===r.id&&c.completed_on===today);
      const {error:e}=await supabase.from("member_ritual_completions").delete().eq("id",row.id);if(e)setError(e.message);else await load();
    }else{
      const {data:{user}}=await supabase.auth.getUser();
      const {error:e}=await supabase.from("member_ritual_completions").insert({ritual_id:r.id,user_id:user.id,completed_on:today});
      if(e)setError(e.message);else{setNotice("Logged. Keep building.");await load();}
    }
  }
  async function toggleActive(r){const {error:e}=await supabase.from("member_rituals").update({is_active:!r.is_active,updated_at:new Date().toISOString()}).eq("id",r.id);if(e)setError(e.message);else await load();}
  async function remove(r){if(!window.confirm("Delete this ritual and its reminder and completion history?"))return;const {error:e}=await supabase.from("member_rituals").delete().eq("id",r.id);if(e)setError(e.message);else await load();}

  return <section className="rituals-page">
    <header className="rituals-hero"><p className="eyebrow">RITUALS / BUILD THE LIFE THAT SUPPORTS THE GOALS</p><h3>SMALL ACTIONS.<br/><em>REAL MOMENTUM.</em></h3><p>Build routines around the things that matter. Missed a day? No reset, no guilt. Just pick it back up.</p><button className="button-primary" onClick={()=>setShowForm(v=>!v)}><Plus size={16}/>{showForm?"CLOSE":"CREATE A RITUAL"}</button></header>
    <div className="rituals-stats"><div><Flame/><b>{streak}</b><span>DAY STREAK</span></div><div><CalendarDays/><b>{weekDone}</b><span>COMPLETIONS THIS WEEK</span></div><div><Check/><b>{active.length}</b><span>ACTIVE RITUALS</span></div></div>
    {showForm&&<form className="ritual-form" onSubmit={saveRitual}><p className="eyebrow">MAKE IT YOURS / NEW RITUAL</p><label>What do you want to make part of your routine?<input required maxLength="120" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Example: Take a 15-minute walk"/></label><label>Notes (optional)<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows="2" maxLength="1000" placeholder="Anything that helps you follow through."/></label><div className="ritual-form-grid"><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c.v} value={c.v}>{c.l}</option>)}</select></label><label>Schedule<select value={schedule} onChange={e=>setSchedule(e.target.value)}><option value="daily">Every day</option><option value="selected_days">Selected days</option><option value="weekly">Weekly</option></select></label></div>{schedule!=="daily"&&<div className="ritual-days">{days.map(d=><button type="button" key={d.v} className={weekdays.includes(d.v)?"selected":""} onClick={()=>setWeekdays(w=>w.includes(d.v)?w.filter(x=>x!==d.v):[...w,d.v].sort())}>{d.l}</button>)}</div>}<div className="ritual-reminder-builder"><p className="eyebrow"><Bell size={13}/> REMINDER TIMES</p>{times.map((time,i)=><div className="ritual-time-row" key={i}><input aria-label={"Reminder time "+(i+1)} type="time" value={time} onChange={e=>setTimes(t=>t.map((v,j)=>j===i?e.target.value:v))}/>{times.length>1&&<button type="button" onClick={()=>setTimes(t=>t.filter((_,j)=>j!==i))}>REMOVE</button>}</div>)}<button type="button" className="ritual-add-time" onClick={()=>setTimes(t=>[...t,"12:00"])}>+ ADD ANOTHER TIME</button><label>Reminder wording<input maxLength="240" value={reminderMessage} onChange={e=>setReminderMessage(e.target.value)}/></label><div className="ritual-push-setup"><div><b>PHONE NOTIFICATIONS</b><span>{pushStatus==="enabled"?"This device is connected for reminders.":pushStatus==="unsupported"?"This browser does not support push notifications.":"Enable notifications on this device to receive scheduled reminders."}</span></div><button type="button" className="ritual-push-button" onClick={enablePush} disabled={pushBusy||pushStatus==="enabled"||pushStatus==="unsupported"}>{pushBusy?"CONNECTING...":pushStatus==="enabled"?"ENABLED":"ENABLE PHONE REMINDERS"}</button></div><p className="ritual-note">Times use your device timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone||"local time"}. Scheduled phone delivery is being connected separately.</p></div><button className="button-primary" type="submit" disabled={saving||!title.trim()||weekdays.length===0}>{saving?"SAVING...":"SAVE RITUAL"} <Check size={16}/></button></form>}
    {error&&<p className="form-error">{error}</p>}{notice&&<p className="form-success">{notice}</p>}
    <div className="rituals-list-heading"><div><p className="eyebrow">YOUR ROUTINE / NO PERFECTION REQUIRED</p><h4>YOUR <em>RITUALS.</em></h4></div><button className="member-refresh" onClick={load} disabled={loading}><RefreshCw size={14}/> REFRESH</button></div>
    {loading?<p className="rituals-empty">Loading your rituals...</p>:rituals.length===0?<div className="rituals-empty"><Clock3/><h4>Nothing here yet.</h4><p>Start with one small action you can repeat. You can build from there.</p></div>:<div className="rituals-cards">{rituals.map(r=><article className={"ritual-card "+(!r.is_active?"paused":"")} key={r.id}><div className="ritual-card-top"><span>{categories.find(c=>c.v===r.category)?.l||"Personal"} / {r.schedule_type==="daily"?"DAILY":r.weekdays.map(d=>days[d].l).join(" · ")}</span><div><button aria-label={r.is_active?"Pause ritual":"Resume ritual"} onClick={()=>toggleActive(r)}>{r.is_active?<Pause size={15}/>:<Play size={15}/>}</button><button aria-label="Delete ritual" onClick={()=>remove(r)}><Trash2 size={15}/></button></div></div><h5>{r.title}</h5>{r.notes&&<p>{r.notes}</p>}<div className="ritual-reminder-list">{(reminders[r.id]||[]).map(rem=><span key={rem.id}><Bell size={12}/>{rem.reminder_time.slice(0,5)} · {rem.message||"Reminder"}</span>)}</div><div className="ritual-card-bottom"><span>{r.is_active?"KEEP SHOWING UP":"PAUSED"}</span><button className={doneToday.has(r.id)?"completed":""} onClick={()=>toggleComplete(r)} disabled={!r.is_active}>{doneToday.has(r.id)?<><Check size={15}/> DONE TODAY</>:<>MARK COMPLETE <Check size={15}/></>}</button></div></article>)}</div>}
    <p className="rituals-kind-note">A missed day doesn't erase your progress. RITUALS is here to support you, not grade you.</p>
  </section>;
}
