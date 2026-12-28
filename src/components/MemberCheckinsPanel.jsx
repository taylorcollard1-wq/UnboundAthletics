import {useEffect,useState} from "react";
import {CalendarDays,LoaderCircle} from "lucide-react";
import {supabase} from "../lib/supabase.js";

export default function MemberCheckinsPanel(){
 const [items,setItems]=useState([]),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let active=true;(async()=>{const r=await supabase.from("coaching_checkins").select("id,scheduled_at,status,trainer_note").order("scheduled_at",{ascending:true});if(!active)return;if(r.error)setError(r.error.message);else setItems(r.data||[]);setBusy(false)})();return()=>{active=false}},[]);
 return <section className="member-checkins"><p className="eyebrow">ONE-ON-ONE COACHING</p><h3>YOUR CHECK-INS.</h3>{busy?<p><LoaderCircle className="spin" size={16}/> Loading check-ins…</p>:error?<p className="form-error">{error}</p>:items.length?items.map(x=><article className="trainer-resource-row" key={x.id}><div><b><CalendarDays size={15}/> {new Date(x.scheduled_at).toLocaleString()}</b><small>{x.status.toUpperCase()}</small>{x.trainer_note&&<p>{x.trainer_note}</p>}</div></article>):<p>Your trainer hasn't scheduled a check-in yet. Your upcoming appointments will appear here.</p>}</section>;
}
