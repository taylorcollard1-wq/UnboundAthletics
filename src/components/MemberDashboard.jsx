import {useEffect,useState} from "react";
import {MessageCircle,Dumbbell,CalendarCheck,ClipboardList,ArrowUpRight,RefreshCw} from "lucide-react";
import {supabase} from "../lib/supabase.js";
export default function MemberDashboard({name="Member",isPaid=false,onNavigate=()=>{}}){
 const [stats,setStats]=useState({unread:0,assignments:0,checkins:0,workouts:0}),[loading,setLoading]=useState(true),[error,setError]=useState("");
 async function load(){setLoading(true);setError("");try{const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user)throw new Error("Please sign in again to view your dashboard.");
 const [messages,plans,checkins,self]=await Promise.all([
 supabase.from("coach_messages").select("*").eq("client_id",user.id),
 isPaid?supabase.rpc("get_workout_history_v1",{p_client_id:null}):Promise.resolve({data:[],error:null}),
 supabase.from("coaching_checkins").select("id,scheduled_at,status").order("scheduled_at",{ascending:true}),
 supabase.rpc("get_my_self_workout_history_v1")
 ]);
 if(messages.error)throw messages.error;if(plans.error)throw plans.error;if(checkins.error)throw checkins.error;if(self.error)throw self.error;
 const incoming=(messages.data||[]).filter(m=>m.sender_id!==user.id);
 const unread=incoming.filter(m=>("read_at" in m)?!m.read_at:("is_read" in m)?!m.is_read:true).length;
 const exercises=(plans.data||[]).flatMap(p=>p.exercises||[]);
 const assignments=exercises.filter(ex=>!(ex.history||[]).some(entry=>entry.completed)).length;
 const upcoming=(checkins.data||[]).filter(c=>!["completed","cancelled","done"].includes(String(c.status||"").toLowerCase())&&new Date(c.scheduled_at)>=new Date()).length;
 if(!loading)setError("");
 setStats({unread,assignments,checkins:upcoming,workouts:(self.data||[]).length});
 }catch(e){setError(e?.message||"Your overview could not be loaded.");}finally{setLoading(false)}}
 useEffect(()=>{load()},[isPaid]);
 const cards=[{label:"UNREAD MESSAGES",value:stats.unread,detail:stats.unread?"Your coach has sent you a message":"You're caught up",icon:MessageCircle,tab:"messages"},{label:"WORKOUTS TO TRACK",value:stats.assignments,detail:stats.assignments?"Assigned exercises not marked complete":"No untracked assigned exercises",icon:ClipboardList,tab:"training"},{label:"UPCOMING CHECK-INS",value:stats.checkins,detail:stats.checkins?"Scheduled coaching sessions":"Nothing scheduled right now",icon:CalendarCheck,tab:"progress"},{label:"PERSONAL WORKOUTS",value:stats.workouts,detail:"Saved in your training notebook",icon:Dumbbell,tab:"training"}];
 return <section className="member-dashboard"><div className="member-welcome"><p className="eyebrow">YOUR SPACE / YOUR NEXT MOVE</p><h3>GOOD TO HAVE<br/><em>YOU HERE, {name.toUpperCase()}.</em></h3><p>Your training at a glance. See what needs your attention and jump straight to it.</p></div><div className="member-dashboard-heading"><div><p className="eyebrow">THE OVERVIEW</p><h3>YOUR <em>STATUS.</em></h3></div><button type="button" className="member-refresh" onClick={load} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>{error&&<p className="form-error">{error}</p>}{loading?<p className="member-workout-state">Gathering your latest activity…</p>:<div className="member-dashboard-grid">{cards.map(card=>{const Icon=card.icon;return <button type="button" className="member-dashboard-card" key={card.label} onClick={()=>onNavigate(card.tab)}><span className="member-dashboard-card-top"><Icon size={18}/><ArrowUpRight size={15}/></span><b className="member-dashboard-value">{card.value}</b><strong>{card.label}</strong><small>{card.detail}</small></button>})}</div>}<div className="member-dashboard-foot"><span>KEEP SHOWING UP / UNBOUND ATHLETICS</span><button type="button" onClick={()=>onNavigate("training")}>GO TO TRAINING <ArrowUpRight size={14}/></button></div></section>;
}
