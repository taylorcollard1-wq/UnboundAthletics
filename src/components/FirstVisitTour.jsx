import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, X } from "lucide-react";

const memberTours = {
  home: ["Your Home tab is your starting point. Check your dashboard for your current focus and recent activity.", "Use the quick links to jump directly to another member area.", "Your profile prompt appears here if you still need to complete your starting information."],
  rituals: ["Use Rituals for recurring routines and consistency-focused activities.", "Open an item to review its details and record your progress when prompted."],
  training: ["Your Training area contains your assigned workouts and training guidance.", "Open a workout to review exercises, sets, reps, and coach notes.", "Record your work as you complete it; available video submissions appear here when enabled."],
  food: ["Use Food Log to record meals and daily nutrition.", "Add foods and review your totals to understand your intake over time."],
  membership: ["Compare the membership tiers and the features included with each one.", "Scroll horizontally through the comparison if the full chart does not fit your screen.", "Choose an upgrade or manage your current membership from the available controls."],
  receipts: ["Review your membership receipts and payment records here.", "Paid members may also see coaching check-in information in this area."],
  messages: ["Use Messages for conversations with your coach when your membership includes messaging.", "Open a conversation to read and send messages; your plan controls the available messaging access."],
  recipes: ["Browse the Recipe Locker for recipes available to your membership.", "Open a recipe to view its ingredients and instructions; locked items show the upgrade path."],
  resources: ["Browse general training, nutrition, recovery, and education resources.", "Open a resource to read its details or watch its linked video."],
  trainers: ["Meet the available trainers and review their information.", "Use the request controls to ask about coaching or a trainer match."],
  support: ["Use Support & Reviews to contact the team or share feedback.", "Choose the appropriate form, describe the issue, and submit it. Reviews are not automatically published to other members."],
  profile: ["Your Profile stores your starting information and account preferences.", "Update your details when your goals or measurements change.", "You can also manage appearance and account-security options here."]
};
const trainerTours = {
  dashboard: ["Your overview brings together current coaching activity and items needing attention.", "Use the overview cards to open the related area and follow up on messages, check-ins, or client activity."],
  inbox: ["Mailbox contains private conversations with your assigned clients and incoming coaching requests.", "Open a client conversation to review the thread and reply."],
  clients: ["Clients shows your assigned coaching roster.", "Select a client to review their profile, progress, plans, and coaching activity."],
  leads: ["New members / Warm Leads lists free members who may be interested in coaching.", "Select a prospect to review permitted contact details and record outreach.", "Use Move to Clients when you are ready to assign the member to a trainer and tier."],
  resources: ["Free Resources lets you create and manage resources available to free members.", "Use the form to add written content or a video, save a draft, then publish it when ready."],
  recipes: ["Recipe Locker is where you create and manage recipes for paid members.", "Add ingredients, instructions, nutrition details, and optional video content, then publish when ready."],
  email: ["Business Email lets you send business correspondence from the workspace.", "Enter the recipient, subject, and message, then send. Replies are handled in the connected inbox."],
  handoffs: ["Handoffs tracks requests to transfer a client between trainers.", "Review the handover details and acknowledge an approved handoff when you receive it."],
  coachingRequests: ["Coaching Requests contains member requests for coaching and trainer matching.", "Review each request and update its status using the available actions."],
  waitlist: ["Waitlist contains coaching requests that are waiting for availability.", "Review the notes and move a request back into review or update its outcome when appropriate."],
  admin: ["Assignments is the Master Trainer area for reviewing trainer and client assignment requests.", "Review pending items and approve or decline them based on the member's needs and team capacity."],
  trainers: ["Trainers lets the Master Trainer manage the trainer team.", "Invite a trainer or send an account setup link to an existing trainer."],
  feedback: ["Support & Reviews collects member support requests, client reviews, and app reviews.", "Review each submission. Client and app reviews remain private until you approve and publish them.", "You can unpublish a review or revoke approval if it should no longer be visible to members."]
};
const memberLabels = {home:"Home",rituals:"Rituals",training:"My Training",food:"Food Log",membership:"Membership",receipts:"Receipts",messages:"Messages",recipes:"Recipe Locker",resources:"Resources",trainers:"Meet / Request Trainers",support:"Support & Reviews",profile:"Profile"};
const trainerLabels = {dashboard:"My Overview",inbox:"Mailbox",clients:"Clients",leads:"New Members / Warm Leads",resources:"Free Resources",recipes:"Recipe Locker",email:"Business Email",handoffs:"Handoffs",coachingRequests:"Coaching Requests",waitlist:"Waitlist",admin:"Assignments",trainers:"Trainers",feedback:"Support & Reviews"};

export default function FirstVisitTour({accountId, scope, tab}) {
  const [stage,setStage] = useState("closed");
  const [step,setStep] = useState(0);
  const [activeTab,setActiveTab] = useState("");
  const tours = scope === "trainer" ? trainerTours : memberTours;
  const labels = scope === "trainer" ? trainerLabels : memberLabels;
  const steps = tours[activeTab] || [];
  const key = useMemo(() => accountId ? "uba:first-visit-tours:v1:"+scope+":"+accountId : "", [accountId,scope]);

  useEffect(() => {
    if (!key || !tab || !tours[tab]) return;
    try {
      const completed = JSON.parse(localStorage.getItem(key) || "[]");
      if (completed.includes(tab)) return;
      setActiveTab(tab);
      setStep(0);
      setStage("choice");
    } catch (error) {
      console.warn("Could not read tutorial progress:", error);
    }
  }, [key,tab,scope]);

  function finish() {
    try {
      const completed = JSON.parse(localStorage.getItem(key) || "[]");
      if (!completed.includes(activeTab)) localStorage.setItem(key,JSON.stringify([...completed,activeTab]));
    } catch (error) {
      console.warn("Could not save tutorial progress:", error);
    }
    setStage("closed");
  }
  if (stage === "closed" || !steps.length) return null;
  return <div role="presentation" style={{position:"fixed",inset:0,zIndex:10000,background:"rgba(7,5,12,.78)",backdropFilter:"blur(7px)",display:"grid",placeItems:"center",padding:"20px"}}>
    <section role="dialog" aria-modal="true" aria-labelledby="uba-tour-title" style={{width:"min(100%,520px)",maxHeight:"min(82vh,680px)",overflowY:"auto",background:"#17131e",color:"#f7f3fb",border:"1px solid var(--member-accent, var(--trainer-accent, #d8c8ff))",boxShadow:"0 0 38px rgba(167,139,250,.22)",borderRadius:18,padding:"24px"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
        <span style={{fontSize:11,letterSpacing:".16em",fontWeight:800,color:"#d8c8ff"}}><BookOpen size={14} style={{verticalAlign:"-3px",marginRight:7}}/> UNBOUND / QUICK TOUR</span>
        <button type="button" aria-label="Skip tutorial" onClick={finish} style={{background:"transparent",border:0,color:"#eee",padding:6,cursor:"pointer"}}><X size={20}/></button>
      </div>
      <p style={{fontSize:11,letterSpacing:".12em",textTransform:"uppercase",color:"#b8aeca",margin:"22px 0 7px"}}>{labels[activeTab] || "Workspace"} {stage==="walk" ? " / STEP "+(step+1)+" OF "+steps.length : " / FIRST VISIT"}</p>
      <h2 id="uba-tour-title" style={{fontSize:24,lineHeight:1.15,margin:"0 0 12px",fontWeight:850}}>{stage==="choice" ? "Want a quick walkthrough?" : "Getting around "+(labels[activeTab]||"this area")}</h2>
      {stage==="choice" ? <><p style={{color:"#d0c9d9",lineHeight:1.6}}>This is your first time opening {labels[activeTab]||"this tab"}. You can take a short, step-by-step tour now or skip it. You won't be asked again for this tab on this account.</p><div style={{display:"flex",flexWrap:"wrap",gap:10,marginTop:22}}><button type="button" onClick={()=>setStage("walk")} style={{flex:1,minWidth:150,border:0,borderRadius:10,padding:"13px 16px",background:"#d8c8ff",color:"#17131e",fontWeight:850,cursor:"pointer"}}>Walk me through it</button><button type="button" onClick={finish} style={{flex:1,minWidth:130,border:"1px solid #6b6178",borderRadius:10,padding:"13px 16px",background:"transparent",color:"#f7f3fb",fontWeight:750,cursor:"pointer"}}>Skip tutorial</button></div></> : <><div style={{fontSize:17,lineHeight:1.65,color:"#e5deed",minHeight:110}}>{steps[step]}</div><div style={{height:5,background:"#393143",borderRadius:9,overflow:"hidden",margin:"20px 0"}}><div style={{height:"100%",width:((step+1)/steps.length*100)+"%",background:"#c4a8ff",transition:"width .2s"}}/></div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}><button type="button" onClick={finish} style={{border:0,background:"transparent",color:"#c9bfd5",padding:"10px 0",cursor:"pointer"}}>Skip tutorial</button><div style={{display:"flex",gap:8}}>{step>0&&<button type="button" onClick={()=>setStep(v=>v-1)} style={{border:"1px solid #6b6178",borderRadius:9,background:"transparent",color:"#fff",padding:"10px 12px",cursor:"pointer"}}><ChevronLeft size={16}/></button>}<button type="button" onClick={()=>step===steps.length-1?finish():setStep(v=>v+1)} style={{border:0,borderRadius:9,background:"#d8c8ff",color:"#17131e",fontWeight:850,padding:"10px 15px",cursor:"pointer"}}>{step===steps.length-1?"Finish":"Next"} {step===steps.length-1?null:<ChevronRight size={16}/>}</button></div></div></>}
    </section>
  </div>;
}
