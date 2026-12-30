import {useEffect,useMemo,useState} from "react";
import {Folder,FolderOpen,ChevronDown,ChevronRight,Archive,CalendarDays} from "lucide-react";
import {supabase} from "../lib/supabase.js";

function dateKey(value){const d=new Date(value);if(Number.isNaN(d.getTime()))return "";return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function displayDate(value){return value?new Date(value).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"Date not recorded";}
function cutoffDate(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-14);return dateKey(d);}
export default function MemberTrainingArchive({isPaid=false}){
 const [open,setOpen]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(""),[selfRecords,setSelfRecords]=useState([]),[coachRecords,setCoachRecords]=useState([]);
 useEffect(()=>{if(!open||selfRecords.length||coachRecords.length)return;let active=true;async function load(){setLoading(true);setError("");try{const [self,coach]=await Promise.all([supabase.rpc("get_my_self_workout_history_v1"),isPaid?supabase.rpc("get_workout_history_v1",{p_client_id:null}):Promise.resolve({data:[],error:null})]);if(self.error)throw self.error;if(coach.error)throw coach.error;if(active){setSelfRecords(Array.isArray(self.data)?self.data:[]);setCoachRecords(Array.isArray(coach.data)?coach.data:[]);}}catch(e){if(active)setError(e?.message||"Saved training records could not be loaded.");}finally{if(active)setLoading(false);}}load();return()=>{active=false};},[open,isPaid,selfRecords.length,coachRecords.length]);
 const cutoff=cutoffDate();
 const archivedSelf=useMemo(()=>selfRecords.filter(x=>dateKey(x.performed_at)&&dateKey(x.performed_at)<cutoff).sort((a,b)=>String(b.performed_at).localeCompare(String(a.performed_at))),[selfRecords,cutoff]);
 const archivedCoach=useMemo(()=>coachRecords.flatMap(plan=>(plan.exercises||[]).flatMap(ex=>(ex.history||[]).filter(entry=>dateKey(entry.performed_at)&&dateKey(entry.performed_at)<cutoff).map(entry=>({...entry,exercise_name:ex.exercise_name,plan_title:plan.session_label||plan.title||"Trainer workout"})))),[coachRecords,cutoff]);
 const total=archivedSelf.length+archivedCoach.length;
 return <section className="member-training-archive">
  <button type="button" className="member-archive-folder" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>
   <span className="member-archive-icon">{open?<FolderOpen size={22}/>:<Folder size={22}/>}</span>
   <span className="member-archive-folder-copy"><b>SAVED TRAINING RECORDS</b><small>Archive · Older than 2 weeks</small></span>
   <span className="member-archive-count">{total} {total===1?"record":"records"}</span>
   {open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}
  </button>
  {open&&<div className="member-archive-content">
   <div className="member-archive-intro"><Archive size={16}/><p>Older training entries are kept here so your daily notebook stays focused on recent and upcoming sessions. Records remain saved to your account.</p></div>
   {loading&&<p className="member-workout-state">Opening your saved records…</p>}
   {error&&<p className="form-error">{error}</p>}
   {!loading&&!error&&total===0&&<p className="member-archive-empty">No training records older than two weeks yet. They’ll be collected here automatically.</p>}
   {!loading&&!error&&archivedSelf.map(session=><article className="member-archive-record" key={"self-"+session.session_id}><div className="member-history-meta"><strong>{session.title||"Independent workout"}</strong><span>{displayDate(session.performed_at)}</span></div><small>PERSONAL WORKOUT</small>{session.notes&&<p>{session.notes}</p>}{(session.exercises||[]).map((ex,i)=><div className="member-archive-exercise" key={i}><b>{ex.exercise_name}</b><span>{(ex.sets||[]).map(set=>"Set "+set.set_number+": "+set.reps_completed+" reps × "+set.actual_weight+" "+set.weight_unit).join(" · ")}</span></div>)}</article>)}
   {!loading&&!error&&archivedCoach.map((entry,i)=><article className="member-archive-record" key={"coach-"+(entry.workout_log_id||i)}><div className="member-history-meta"><strong>{entry.plan_title} · {entry.exercise_name}</strong><span>{displayDate(entry.performed_at)}</span></div><small>TRAINER-PROGRAMMED WORKOUT</small>{entry.notes&&<p>{entry.notes}</p>}<div className="member-archive-exercise"><span>{(entry.sets||[]).map(set=>"Set "+set.set_number+": "+set.reps_completed+" reps × "+set.actual_weight+" "+set.weight_unit).join(" · ")}</span></div></article>)}
  </div>}
 </section>;
}
