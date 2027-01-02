import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUpRight, Menu, X, Activity, Dumbbell, MoveUpRight, Utensils,
  Camera, ChevronRight, ChevronDown, LockKeyhole, LogOut, UserRound, LoaderCircle, BookOpen, Users, ChefHat, Music2, Fingerprint, CalendarDays, LifeBuoy
} from "lucide-react";
import { supabase } from "./lib/supabase.js";
import ConfirmationWelcome from "./components/ConfirmationWelcome.jsx";
import MemberWorkoutPanel from "./components/MemberWorkoutPanel.jsx";
import MemberFoodLog from "./components/MemberFoodLog.jsx";
import MemberDashboard from "./components/MemberDashboard.jsx";
import MemberTrainingArchive from "./components/MemberTrainingArchive.jsx";
import MemberResourcePanel from "./components/MemberResourcePanel.jsx";
import MemberProgressPanel from "./components/MemberProgressPanel.jsx";
import MemberReceiptsPanel from "./components/MemberReceiptsPanel.jsx";
import MemberMessagingPanel from "./components/MemberMessagingPanel.jsx";
import MemberTrainerRequestPanel from "./components/MemberTrainerRequestPanel.jsx";
import MemberCheckinsPanel from "./components/MemberCheckinsPanel.jsx";
import MemberVideoSubmissionPanel from "./components/MemberVideoSubmissionPanel.jsx";
import PaidCoachingIntake from "./components/PaidCoachingIntake.jsx";
import HeightPicker from "./components/HeightPicker.jsx";
import CoachWorkspace from "./components/CoachWorkspace.jsx";
import { TrainerProfileOnboarding, PublicTrainerDirectory } from "./components/TrainerPublicProfiles.jsx";
import MemberRituals from "./components/MemberRituals.jsx";
import MemberSupportFeedback from "./components/MemberSupportFeedback.jsx";

const nav = ["The approach", "Meet the trainers", "Membership", "My Profile", "FAQ"];
const MEMBER_TABS = new Set(["home","rituals","training","food","membership","receipts","messages","recipes","resources","trainers","support","profile"]);
function savedMemberTab(user) {
  if (!user?.id) return "home";
  try {
    const local = window.localStorage.getItem("uba:last-member-tab:" + user.id);
    if (MEMBER_TABS.has(local)) return local;
  } catch {}
  const remote = user.user_metadata?.last_member_tab;
  return MEMBER_TABS.has(remote) ? remote : "home";
}
const memberThemes = [{id:"rose",label:"Riot Rose",accent:"#c75b72",glow:"rgba(199,91,114,.34)",soft:"#e7a0ad"},{id:"violet",label:"Afterglow",accent:"#a78bfa",glow:"rgba(167,139,250,.34)",soft:"#c4b5fd"},{id:"blue",label:"Voltage",accent:"#55b9ed",glow:"rgba(85,185,237,.34)",soft:"#9bdcf7"},{id:"green",label:"Venom",accent:"#55c49a",glow:"rgba(85,196,154,.32)",soft:"#9be3c4"},{id:"amber",label:"Wildfire",accent:"#e5a34c",glow:"rgba(229,163,76,.32)",soft:"#f2c27e"},{id:"red",label:"Bloodline",accent:"#d83a4e",glow:"rgba(216,58,78,.34)",soft:"#f08b98"},{id:"lavender",label:"Siren",accent:"#d8c8ff",glow:"rgba(216,200,255,.34)",soft:"#eee5ff"},{id:"silver",label:"Ghost",accent:"#b9c2cc",glow:"rgba(185,194,204,.30)",soft:"#e0e5eb"},{id:"seafoam",label:"Riptide",accent:"#78d6c3",glow:"rgba(120,214,195,.32)",soft:"#b2eee1"},{id:"babypink",label:"Baby pink",accent:"#f4a6c1",glow:"rgba(244,166,193,.34)",soft:"#ffd1df"},{id:"steel",label:"Midnight steel",accent:"#5f91b5",glow:"rgba(95,145,181,.34)",soft:"#a9cbe2"}];
const emptyIntake = { age_years: "", gender: "", current_weight: "", weight_unit: "lb", height_inches: "", goals: "" };
const tierDisplay = (membership) => {
  const code = String(membership?.plan_code || "free").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const labels = {
    free: "THE ENTRY 🔓", entry: "THE ENTRY 🔓", the_entry: "THE ENTRY 🔓",
    starter: "BREAKTHROUGH ⚡", breakthrough: "BREAKTHROUGH ⚡",
    plus: "REBELLION 🤘🏻", rebellion: "REBELLION 🤘🏻",
    elite: "UNLEASHED 🔥", unleashed: "UNLEASHED 🔥"
  };
  return labels[code] || (membership?.is_paid ? "UNBOUND MEMBER" : "THE ENTRY 🔓");
};



function MemberPortal({ user, membership, intake, setIntake, hasIntake, hasPaidIntake, onPaidIntakeComplete, busy, error, message, memberTab, setMemberTab, onSaveIntake, onSignOut, messagingConsent, onMessagingConsent, onCheckout, onManageBilling, installPrompt, onInstall, onBack, themeColor, onThemeChange, showPasskeyOnboarding, onPasskeyOnboardingClose, previewMode = false }) {
  const [passkeyBusy,setPasskeyBusy]=useState(false); const [passkeyError,setPasskeyError]=useState("");
  const [passkeyRegistered,setPasskeyRegistered]=useState(false); const [passkeyStatusReady,setPasskeyStatusReady]=useState(false);
  useEffect(() => {
    let active = true;
    async function checkPasskeys() {
      if (!user?.id) return;
      try {
        if (supabase.auth.passkey?.list) {
          const { data, error } = await supabase.auth.passkey.list();
          if (error) throw error;
          if (active) setPasskeyRegistered(Array.isArray(data) && data.length > 0);
        }
      } catch (error) {
        console.warn("Unable to check registered passkeys:", error);
      } finally {
        if (active) setPasskeyStatusReady(true);
      }
    }
    setPasskeyStatusReady(false);
    checkPasskeys();
    return () => { active = false; };
  }, [user?.id]);
  async function addPasskey(){
    setPasskeyBusy(true);setPasskeyError("");
    try {
      if (!supabase.auth.registerPasskey) throw new Error("Passkey support is unavailable in this browser version.");
      const { error } = await supabase.auth.registerPasskey();
      if (error) throw error;
      setPasskeyRegistered(true);
      return true;
    } catch(e) {
      setPasskeyError(e.message||"We couldn't add your passkey. Please try again.");
      return false;
    } finally {
      setPasskeyBusy(false);
    }
  }
  const [showMemberAppearance,setShowMemberAppearance]=useState(false);
  const [pendingCheckoutPlan,setPendingCheckoutPlan]=useState("");
  const memberTabsRef=useRef(null);
  const memberTabsScrollLeft=useRef(0);
  const memberTabsScrollKey="uba:member-tabs-scroll:"+user.id;
  useLayoutEffect(()=>{const menu=memberTabsRef.current;if(!menu)return;let saved=memberTabsScrollLeft.current;try{const stored=window.localStorage.getItem(memberTabsScrollKey);if(stored!==null)saved=Number(stored)||0;}catch{}menu.scrollLeft=saved;memberTabsScrollLeft.current=saved;},[memberTab,memberTabsScrollKey]);
  const saveMemberTabsScroll=e=>{const left=e.currentTarget.scrollLeft;memberTabsScrollLeft.current=left;try{window.localStorage.setItem(memberTabsScrollKey,String(left));}catch{}};
  const tabs = [["home","HOME",Activity],["rituals","RITUALS",CalendarDays],["training","MY TRAINING",Dumbbell],["food","FOOD LOG",Utensils],["receipts","RECEIPTS",Camera],["messages","MESSAGES",UserRound],["recipes","RECIPE LOCKER",ChefHat],["resources","RESOURCES",BookOpen],["trainers","REQUEST A TRAINER",Users],["support","SUPPORT & REVIEWS",LifeBuoy],["profile","MY PROFILE",LockKeyhole]];
  const name = user.user_metadata?.display_name || user.email?.split("@")[0] || "Member";
  const firstName = name.trim().split(/\s+/)[0] || "Member";
  const isPaidMember = Boolean(membership?.is_paid && membership?.membership_status === "active");
  const planCode = String(membership?.plan_code || "free").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const canAccessRecipeLocker = isPaidMember && ["plus","rebellion","elite","unleashed"].includes(planCode);
  const tierLabel = tierDisplay(membership);
  const headings = { "paid-intake":"COACHING INTAKE.",home:"WELCOME BACK.",rituals:"RITUALS.",training:"YOUR TRAINING.",food:"YOUR FOOD LOG.",membership:"MEMBERSHIP OPTIONS.",receipts:"YOUR RECEIPTS.",messages:"YOUR COACH.",recipes:"YOUR RECIPE LOCKER.",resources:"FIELD NOTES.",trainers:"MEET YOUR TRAINERS.",support:"SUPPORT & FEEDBACK.",profile:"YOUR PROFILE."};
  const theme = memberThemes.find(option => option.id === themeColor) || memberThemes[0];
  return <main className="member-shell" style={{"--member-accent":theme.accent,"--member-glow":theme.glow,"--member-accent-soft":theme.soft}}>
    {showPasskeyOnboarding&&<div className="modal-backdrop" role="presentation"><section className="auth-modal passkey-onboarding-modal" role="dialog" aria-modal="true" aria-labelledby="passkey-onboarding-title"><button type="button" className="modal-close" aria-label="Skip passkey setup" onClick={onPasskeyOnboardingClose}><X size={18}/></button><p className="eyebrow">WELCOME TO UNBOUND / ACCOUNT SECURITY</p><h3 id="passkey-onboarding-title">MAKE YOUR NEXT SIGN-IN <em>EASIER.</em></h3><p>Set up a passkey to sign in with your fingerprint, face recognition, or device screen lock. Your biometric data stays on your device.</p>{passkeyError&&<p className="form-error">{passkeyError}</p>}<button type="button" className="button-primary" onClick={async()=>{if(await addPasskey())onPasskeyOnboardingClose();}} disabled={passkeyBusy}>{passkeyBusy?<LoaderCircle className="spin" size={16}/>:<Fingerprint size={16}/>} Set up passkey <ArrowUpRight size={15}/></button><button type="button" className="button-outline" onClick={onPasskeyOnboardingClose} disabled={passkeyBusy}>Skip for later</button></section></div>}
    <header className="member-topbar"><a className="wordmark" href="#member-home" onClick={e=>{e.preventDefault();setMemberTab("home");}} aria-label="Unbound Athletics member home"><span className="brand-logo">Unbound</span><span className="brand-athletics">ATHLETICS</span></a><div className="member-topbar-actions"><button className="member-back" onClick={previewMode ? onBack : onSignOut} disabled={busy}>{previewMode ? <><Users size={15}/> BACK TO TRAINER PORTAL</> : <><LogOut size={15}/> SIGN OUT</>}</button></div></header>{previewMode&&<div role="status" className="member-preview-banner"><strong>TRAINER PREVIEW</strong><span>You are viewing the member-side interface using your own trainer account. Member records remain private; this preview does not open another client’s information.</span></div>}
    {(!hasIntake || (isPaidMember && !hasPaidIntake)) && <aside className="member-history-reminder" role="status"><div><p className="eyebrow">ONE IMPORTANT NEXT STEP</p><strong>YOUR MEMBER HISTORY IS WAITING.</strong><p>{isPaidMember ? "Complete your starting profile and detailed coaching history so your coach can understand your goals, routine, training experience and needs." : "Complete your starting profile so your training team can understand your goals, routine and starting point."} You can do this now or later — all your member tabs remain available.</p></div><button type="button" onClick={()=>setMemberTab("profile")}>COMPLETE MY HISTORY <ArrowUpRight size={15}/></button></aside>}
    <div className="member-layout"><aside className="member-sidebar"><p className="eyebrow">YOUR SPACE / UNBOUND</p><h1>YOUR WORK.<br/><em>YOUR TERMS.</em></h1>
      <nav ref={memberTabsRef} className="member-tabs" aria-label="Member pages" onScroll={saveMemberTabsScroll} onPointerDown={saveMemberTabsScroll}>{tabs.map(([id,label,Icon])=><button key={id} type="button" className={`${memberTab===id?"active":""} ${id==="messages"&&!isPaidMember?"locked":""}`} onClick={()=>{saveMemberTabsScroll({currentTarget:memberTabsRef.current});setMemberTab(id);}}><Icon size={16}/>{label}{id==="messages"&&!isPaidMember?<LockKeyhole size={13}/>:memberTab===id?<ChevronRight size={14}/>:null}</button>)}</nav>
      <div className="member-sidebar-account"><UserRound size={17}/><span><b>{name}</b><small>{tierLabel}</small></span></div></aside>
      <section className="member-page">{memberTab==="profile"&&<div className="section-tag">[ 04 — MY PROFILE ]</div>}<div className="member-page-heading"><div><p className="eyebrow">UNBOUND ATHLETICS / MEMBER SPACE</p><h2>{headings[memberTab]}</h2></div><span className="member-status">{membership?.membership_status||"MEMBER"} / {tierLabel}</span></div>
        {pendingCheckoutPlan?<PaidCoachingIntake userId={user.id} planCode={pendingCheckoutPlan} onCheckout={onCheckout} onCancel={()=>setPendingCheckoutPlan("")}/>:<>
        {memberTab==="home"&&<div className="member-home-page"><MemberDashboard name={firstName} isPaid={isPaidMember} onNavigate={setMemberTab}/><div className="member-quick-grid">{tabs.filter(([id])=>id!=="home"&&id!=="profile").map(([id,label,Icon])=><button key={id} onClick={()=>setMemberTab(id)}><Icon/><span>{label}</span><ChevronRight/></button>)}</div>{!hasIntake&&<MemberProfilePrompt onClick={()=>setMemberTab("profile")}/>}</div>}
        {memberTab==="rituals"&&<MemberRituals/>}
        {memberTab==="food"&&<MemberFoodLog/>}
        {memberTab==="training"&&<><MemberWorkoutPanel isPaid={isPaidMember} onUpgrade={()=>setMemberTab("membership")}/>{isPaidMember&&<MemberVideoSubmissionPanel isPaid={isPaidMember}/>}</>}
        {memberTab==="membership"&&<MembershipOptions membership={membership} busy={busy} error={error} message={message} onCheckout={code=>setPendingCheckoutPlan(code)} onManageBilling={onManageBilling} onRequestUpgrade={()=>setMemberTab("trainers")} onFreeSignup={()=>setMemberTab("home")}/>}
        
        {memberTab==="receipts"&&<><MemberReceiptsPanel isPaid={isPaidMember} isUnleashed={planCode==="unleashed"||planCode==="elite"}/>{isPaidMember&&<MemberCheckinsPanel/>}</> }
        {memberTab==="messages"&&(!isPaidMember?<LockedFeatureCard kind="messages" onUpgrade={()=>setMemberTab("membership")}/>:<MemberMessagingPanel canSend={true}/>)}
        {memberTab==="recipes"&&<MemberResourcePanel category="recipe" isPaid={canAccessRecipeLocker} onUpgrade={()=>setMemberTab("membership")}/>}{memberTab==="resources"&&<MemberResourcePanel/>}
        {memberTab==="trainers"&&<MemberTrainerRequestPanel/>}
        {memberTab==="support"&&<MemberSupportFeedback/>}
        {memberTab==="profile"&&<div className="member-profile-page"><div className="member-profile-intro"><p className="eyebrow">YOUR STARTING POINT</p><h3>THE DETAILS THAT<br/><em>HELP US BUILD AROUND YOU.</em></h3><p>{hasIntake?"Your starting profile is saved. Update it whenever something changes.":"A few details help us make your starting point yours. Your goals don't have to be about weight or appearance."}</p></div>
          <div className="membership-strip"><span>MEMBERSHIP</span><strong>{tierLabel} · {membership?.membership_status??"Checking"}</strong></div>
          <section className="member-appearance-wrap"><button type="button" className="member-appearance-toggle" aria-expanded={showMemberAppearance} onClick={()=>setShowMemberAppearance(value=>!value)}><span><small>MAKE IT YOURS / APPEARANCE</small><b>CHOOSE YOUR ACCENT</b></span><ChevronDown size={18}/></button>{showMemberAppearance&&<section className="member-theme-settings"><p>Change the glow and highlight color across your member space. Your choice is saved to your account.</p><div className="member-theme-options" role="group" aria-label="Choose your member theme">{memberThemes.map(option=><button type="button" key={option.id} className={"member-theme-option "+(themeColor===option.id?"selected":"")} onClick={()=>onThemeChange(option.id)} aria-pressed={themeColor===option.id} disabled={busy}><span className="member-theme-swatch" style={{background:option.accent,boxShadow:"0 0 18px "+option.glow}}/><span>{option.label}</span>{themeColor===option.id&&<b>SELECTED</b>}</button>)}</div></section>}</section>
          {isPaidMember&&<section className="member-paid-consultation"><p className="eyebrow">PAID MEMBERSHIP / COACHING CONSULTATION</p><h3>YOUR COACHING <em>INTAKE.</em></h3><p>Your consultation form lives here. Complete it when you are ready, and return to update it later. All other member tabs remain available.</p><PaidCoachingIntake userId={user.id} onComplete={onPaidIntakeComplete}/></section>}<MemberTrainingArchive isPaid={Boolean(membership?.is_paid)} />
          {passkeyStatusReady&&!passkeyRegistered&&<section className="member-install-card"><p className="eyebrow">OPTIONAL / ACCOUNT SECURITY</p><h3>MAKE SIGN-IN <em>EASIER.</em></h3><p>Set up a passkey now to sign in with your device’s fingerprint, face recognition, or screen lock. Your biometric data stays on your device. You can skip this and set it up later from your Profile.</p>{passkeyError&&<p className="form-error">{passkeyError}</p>}<button type="button" className="button-primary" onClick={addPasskey} disabled={passkeyBusy}>{passkeyBusy?<LoaderCircle className="spin" size={16}/>:<Fingerprint size={16}/>} Set up a passkey <ArrowUpRight size={15}/></button></section>}
          {!membership?.is_paid&&<label className="messaging-consent"><input type="checkbox" checked={messagingConsent} onChange={e=>onMessagingConsent(e.target.checked)} disabled={busy}/><span className="consent-copy"><b className="consent-optional">OPTIONAL / TRAINER CONTACT</b>I’m okay with Unbound Athletics trainers contacting me about coaching and membership options. You can leave this unchecked.</span></label>}
          <form className="auth-form intake-form" onSubmit={onSaveIntake}><div className="form-grid">
            <label>Age<input type="number" required min="13" max="110" value={intake.age_years} onChange={e=>setIntake({...intake,age_years:e.target.value})}/></label>
            <label>Gender<select required value={intake.gender} onChange={e=>setIntake({...intake,gender:e.target.value})}><option value="">Select</option><option>Female</option><option>Male</option><option>Transgender / transitioning</option><option>Nonbinary</option><option>Self-describe</option></select></label>
            <label>Current weight<input type="number" required min="1" step="0.1" value={intake.current_weight} onChange={e=>setIntake({...intake,current_weight:e.target.value})}/></label>
            <label>Unit<select value={intake.weight_unit} onChange={e=>setIntake({...intake,weight_unit:e.target.value})}><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select></label>
            <HeightPicker required value={intake.height_inches} onChange={value=>setIntake({...intake,height_inches:value})}/>
          </div><label>What are you working toward?<textarea required rows="3" value={intake.goals} onChange={e=>setIntake({...intake,goals:e.target.value})} placeholder="Your goals don't have to be about weight or appearance."/></label>
          {error&&<p className="form-error">{error}</p>}{message&&<p className="form-success">{message}</p>}
          <button className="button-primary" type="submit" disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:null}{hasIntake?"Update starting profile":"Save starting profile"} <ArrowUpRight size={16}/></button></form>
          <section className="member-install-card"><p className="eyebrow">ONE LAST STEP / ADD TO HOME SCREEN</p><h3>KEEP UNBOUND <em>WITH YOU.</em></h3><p>This is a website-based app, not an App Store download. Save it to your phone’s home screen for quick, app-like access.</p>{installPrompt&&<button className="button-primary" onClick={onInstall}>Install Unbound Athletics <ArrowUpRight size={15}/></button>}<div className="member-install-steps"><div><b>ANDROID / CHROME</b><span>Tap Chrome’s three-dot menu, choose “Install app” or “Add to Home screen,” and confirm.</span></div><div><b>IPHONE / IPAD / SAFARI</b><span>Tap Share, choose “Add to Home Screen,” then tap Add.</span></div></div></section><button className="signout-button" onClick={onSignOut} disabled={busy}><LogOut size={15}/> Sign out</button></div>}
      </>}
      </section></div>
    <footer className="member-social-footer">
      <span>FIND YOUR PEOPLE / UNBOUND ATHLETICS</span>
      <nav aria-label="Unbound Athletics social media">
        <a href="#" aria-label="Facebook link coming soon" title="Facebook link coming soon" onClick={e=>e.preventDefault()}><Users size={19}/></a>
        <a href="#" aria-label="Instagram link coming soon" title="Instagram link coming soon" onClick={e=>e.preventDefault()}><Camera size={19}/></a>
        <a href="#" aria-label="TikTok link coming soon" title="TikTok link coming soon" onClick={e=>e.preventDefault()}><Music2 size={19}/></a>
      </nav>
    </footer>
    </main>;
}

function MembershipOptions({membership,busy,error,message,onCheckout,onManageBilling,onRequestUpgrade,onFreeSignup}) {
  const currentCode = String(membership?.plan_code || "free").toLowerCase();
  const paidActive = Boolean(membership?.is_paid && membership?.membership_status === "active");
  const tiers=[
    {code:"free",name:"THE ENTRY 🔓",price:"Free",program:"Self-logged workouts",foodHydrationNutrition:"Food lookup + daily food log · Water + supplement logs · Daily calories, macros + micronutrients",recipes:"—",receipts:"Progress records, weight + dated history",photosAndDexa:"—",messages:"—",checkins:"—",response:"—"},
    {code:"breakthrough",name:"BREAKTHROUGH ⚡",price:"$49/mo",program:"Monthly trainer plan",foodHydrationNutrition:"Food lookup + daily food log · Water + supplement logs · Daily calories, macros + micronutrients",recipes:"—",receipts:"Weight + dated history",photosAndDexa:"Photo uploads + comparisons",messages:"1 conversation thread / week",checkins:"Monthly personal check-in (phone/video)",response:"Within 24 hours"},
    {code:"rebellion",name:"REBELLION 🤘🏻",price:"$99/mo",program:"Weekly assigned plan",foodHydrationNutrition:"Food lookup + daily food log · Water + supplement logs · Daily calories, macros + micronutrients",recipes:"Recipe Locker + recipe builder",receipts:"Weight + dated history",photosAndDexa:"Photo uploads + comparisons",messages:"2 conversation threads / week",checkins:"Personal check-in every 2 weeks (phone/video)",response:"Within 12 hours"},
    {code:"unleashed",name:"UNLEASHED 🔥",price:"$199/mo",program:"Weekly assigned plan",foodHydrationNutrition:"Food lookup + daily food log · Water + supplement logs · Daily calories, macros + micronutrients",recipes:"Recipe Locker + recipe builder",receipts:"Progress records, weight + dated history",photosAndDexa:"Photo uploads + comparisons · DEXA report uploads",messages:"Daily trainer messaging",checkins:"Weekly personal check-in (phone/video)",response:"Within 8 hours"}
  ];
  return <section className="membership-page"><div className="membership-head"><p className="eyebrow">CHOOSE YOUR LEVEL / KEEP MOVING</p><h3>FIND YOUR <em>PACE.</em></h3><p>Every level gives you room to build. Choose the amount of structure and coaching that supports the work you want to do.</p></div><div className="membership-current">CURRENT MEMBERSHIP <strong>{tierDisplay(membership)}</strong></div><div className="membership-scroll-cue" aria-hidden="true"><span className="membership-scroll-arrow">SCROLL RIGHT <span>→</span></span></div><div className="membership-table-wrap" role="region" aria-label="Membership comparison. Swipe horizontally to compare all tiers." tabIndex="0"><table className="membership-table"><thead><tr><th>WHAT'S INCLUDED</th>{tiers.map(t=><th key={t.name}>{t.name}<strong>{t.price}</strong></th>)}</tr></thead><tbody>{[["Training", "program"],["Food, hydration + nutrition","foodHydrationNutrition"],["Recipe Locker","recipes"],["Receipts / progress history","receipts"],["Progress photos + DEXA reports","photosAndDexa"],["Trainer messaging","messages"],["Personal coaching check-ins","checkins"],["Trainer response target","response"]].map(([label,key])=><tr key={key}><th>{label}</th>{tiers.map(t=><td key={t.name}>{t[key]}</td>)}</tr>)}<tr className="membership-actions-row"><th>YOUR NEXT STEP</th>{tiers.map(t=><td key={t.code}>{t.code==="free"?<button type="button" className="membership-tier-cta tier-cta-free" onClick={onFreeSignup} disabled={busy}>{membership?"OPEN FREE ACCESS":"START FREE"} <ArrowUpRight size={15}/></button>:paidActive?(currentCode===t.code?<button className="membership-tier-cta" onClick={onManageBilling} disabled={busy}>MANAGE BILLING <ArrowUpRight size={15}/></button>:<span className="membership-current-column">MEMBERSHIP ACTIVE</span>):<button className={"membership-tier-cta tier-cta-"+t.code} onClick={()=>onCheckout(t.code)} disabled={busy}>{busy?<LoaderCircle className="spin" size={15}/>:null}CHOOSE {t.name.replace(/ [⚡🤘🏻🔥]+$/u,"")} <ArrowUpRight size={15}/></button>}</td>)}</tr></tbody></table></div>{error&&<p className="form-error">{error}</p>}{message&&<p className="form-success">{message}</p>}<p className="membership-footnote">Paid memberships are billed monthly. Secure payment is handled by Stripe. You can manage payment methods and eligible subscription changes from your billing portal.</p><MembershipPeek /><button className="membership-tier-cta tier-cta-unleashed membership-request-button" onClick={onRequestUpgrade}>Questions about coaching? Contact a trainer <ArrowUpRight size={15}/></button></section>;;
}

function MembershipPeek() {
  return <section className="membership-peek" aria-label="Previews of the Unbound Athletics member app">
    <div className="membership-peek-heading"><div><p className="eyebrow">INSIDE THE MEMBER SPACE</p><h4>TAKE A <em>LOOK AROUND.</em></h4></div><p>Interface previews of the spaces, tools and details you'll use as a member.</p></div>
    <div className="membership-peek-grid">
      <article className="membership-peek-card" style={{"--peek-accent":"#c75b72"}}><div className="peek-app-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER</span></b><span>☰</span></div><div className="peek-app-layout"><aside><b>UBA</b><i className="on">HOME</i><i>TRAINING</i><i>RECEIPTS</i><i>MESSAGES</i><i>RESOURCES</i></aside><main><small>YOUR SPACE / YOUR NEXT MOVE</small><h5>GOOD TO HAVE<br/><em>YOU HERE.</em></h5><p>Your training at a glance. See what needs your attention and jump straight to it.</p><div className="peek-screen-heading">YOUR STATUS.</div><div className="peek-dash-grid"><div><b>2</b><strong>UNREAD MESSAGES</strong><small>Your coach has sent you a message</small></div><div><b>4</b><strong>WORKOUTS TO TRACK</strong><small>Assigned exercises not marked complete</small></div><div><b>1</b><strong>UPCOMING CHECK-INS</strong><small>Scheduled coaching sessions</small></div><div><b>6</b><strong>PERSONAL WORKOUTS</strong><small>Saved in your training notebook</small></div></div></main></div></div><span className="peek-card-label">01 / MEMBER DASHBOARD</span><h5>Your whole training life, in one place.</h5><p>Quick access to workouts, messages, check-ins and your personal training activity.</p></article>
      <article className="membership-peek-card" style={{"--peek-accent":"#a78bfa"}}><div className="peek-app-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER</span></b><span>☰</span></div><div className="peek-app-layout"><aside><b>UBA</b><i>HOME</i><i className="on">TRAINING</i><i>PROGRESS</i><i>MESSAGES</i><i>RESOURCES</i></aside><main><small>YOUR PLAN / THIS WEEK</small><h5>EXERCISE <em>LOG PAD.</em></h5><p>Record each set as you go. Your coach's plan stays beside your actual work.</p><div className="peek-log-exercise"><div><b>01 / GOBLET SQUAT</b><small>Target · 3 sets × 10 reps</small></div><div className="peek-log-head"><span>SET</span><span>REPS</span><span>WEIGHT</span><span>DONE</span></div><div className="peek-log-row"><b>1</b><span>10</span><span>25 lb</span><i>✓</i></div><div className="peek-log-row"><b>2</b><span>10</span><span>25 lb</span><i>✓</i></div><div className="peek-log-row pending"><b>3</b><span>—</span><span>—</span><i>○</i></div></div><div className="peek-log-exercise second"><div><b>02 / DUMBBELL ROW</b><small>Target · 3 sets × 12 reps</small></div><div className="peek-log-head"><span>SET</span><span>REPS</span><span>WEIGHT</span><span>DONE</span></div><div className="peek-log-row pending"><b>1</b><span>—</span><span>—</span><i>○</i></div></div><div className="peek-screen-note">SESSION NOTES <i>How did this feel? What should your coach know?</i></div></main></div></div><span className="peek-card-label">02 / EXERCISE LOG PAD</span><h5>Track the work, set by set.</h5><p>See the prescribed sets and reps, enter the reps and weight you completed, mark sets done and leave notes.</p></article>
      <article className="membership-peek-card" style={{"--peek-accent":"#55b9ed"}}><div className="peek-app-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER</span></b><span>☰</span></div><div className="peek-app-layout"><aside><b>UBA</b><i>HOME</i><i>TRAINING</i><i className="on">RECEIPTS</i><i>MESSAGES</i><i>RESOURCES</i></aside><main><small>YOUR DATA / YOUR PACE</small><h5>THE <em>RECEIPTS.</em></h5><div className="peek-screen-heading">YOUR TRACKED MEASUREMENTS</div><div className="peek-metric-grid"><div><small>WEIGHT</small><b>VIEW GRAPH ↗</b></div><div><small>BODY FAT</small><b>VIEW GRAPH ↗</b></div><div><small>WAIST</small><b>VIEW GRAPH ↗</b></div><div><small>HIPS</small><b>VIEW GRAPH ↗</b></div></div><div className="peek-screen-heading">TRACKING HISTORY / WEIGHT</div><div className="peek-real-chart"><svg viewBox="0 0 250 76" aria-hidden="true"><path d="M4 60 L38 49 L72 53 L106 34 L140 40 L174 24 L208 29 L246 9" fill="none" stroke="var(--peek-accent)" strokeWidth="2.5"/><path d="M4 60 L38 49 L72 53 L106 34 L140 40 L174 24 L208 29 L246 9 L246 74 L4 74Z" fill="var(--peek-accent)" opacity=".12"/></svg><small>YOUR HISTORY / ENTRIES OVER TIME</small></div><div className="peek-screen-note">PERFORMANCE NOTES <i>Strength, endurance, milestones...</i></div></main></div></div><span className="peek-card-label">03 / RECEIPTS</span><h5>See the work adding up.</h5><p>Track weight, measurements and body composition over time, with graphs and progress history.</p></article>
      <article className="membership-peek-card" style={{"--peek-accent":"#55c49a"}}><div className="peek-app-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER</span></b><span>☰</span></div><div className="peek-app-layout"><aside><b>UBA</b><i>HOME</i><i>TRAINING</i><i>PROGRESS</i><i className="on">FOOD LOG</i><i>RESOURCES</i></aside><main><small>DAILY NUTRITION / YOUR TARGETS</small><h5>FOOD <em>LOG.</em></h5><div className="peek-nutrition-total"><b>1,240</b><small>CALORIES / 2,000 TARGET</small><div><i/></div></div><div className="peek-macro-grid"><div><b>92g</b><small>PROTEIN</small></div><div><b>118g</b><small>CARBS</small></div><div><b>38g</b><small>FAT</small></div></div><div className="peek-screen-heading">TODAY'S MEALS</div><div className="peek-meal"><b>BREAKFAST</b><span>Greek yogurt + berries</span><small>280 CAL</small></div><div className="peek-meal"><b>LUNCH</b><span>Chicken rice bowl</span><small>460 CAL</small></div><div className="peek-meal"><b>DINNER</b><span>Add a meal +</span><small>—</small></div></main></div></div><span className="peek-card-label">04 / FOOD + NUTRITION</span><h5>Build habits beyond the workout.</h5><p>Log meals, macros, water and supplements, and organize your own recipes.</p></article>
      <article className="membership-peek-card" style={{"--peek-accent":"#e5a34c"}}><div className="peek-app-screen peek-color-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER SETTINGS</span></b><span>⚙</span></div><div className="peek-color-content"><small>MAKE IT YOURS / APPEARANCE</small><h5>CHOOSE YOUR <em>ACCENT.</em></h5><p>Pick the color that follows you through your member space.</p><div className="peek-color-grid"><div><i style={{background:"#d8c8ff"}}/><b>SIREN</b><small>SELECTED</small></div><div><i style={{background:"#c75b72"}}/><b>RIOT ROSE</b></div><div><i style={{background:"#a78bfa"}}/><b>AFTERGLOW</b></div><div><i style={{background:"#55b9ed"}}/><b>VOLTAGE</b></div><div><i style={{background:"#55c49a"}}/><b>VENOM</b></div><div><i style={{background:"#f4a6c1"}}/><b>PRETTY POISON</b></div><div><i style={{background:"#5f91b5"}}/><b>IRONCLAD</b></div><div><i style={{background:"#b9c2cc"}}/><b>GHOST</b></div></div><div className="peek-color-footer"><span>YOUR COLOR / SAVED TO YOUR ACCOUNT</span><b>✓ APPLIED</b></div></div></div><span className="peek-card-label">05 / MAKE IT YOURS</span><h5>Your space. Your color.</h5><p>Choose from the member appearance palettes, from Siren lavender to Riot Rose, Voltage and more.</p></article>
      <article className="membership-peek-card" style={{"--peek-accent":"#d83a4e"}}><div className="peek-app-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER</span></b><span>☰</span></div><div className="peek-app-layout"><aside><b>UBA</b><i>HOME</i><i>TRAINING</i><i>PROGRESS</i><i>MESSAGES</i><i className="on">RESOURCES</i></aside><main><small>FIELD NOTES / FREE MEMBER RESOURCES</small><h5>MOVE MORE. <em>SIT LESS.</em></h5><div className="peek-resource-source">HEALTH & MOVEMENT / 4 MIN READ</div><div className="peek-resource-article"><b>ADULT ACTIVITY: AN OVERVIEW</b><small>CDC · PHYSICAL ACTIVITY BASICS</small><p>Adults should aim for at least <strong>150 minutes of moderate-intensity activity each week</strong>, plus muscle-strengthening activity on 2 days.</p><p>You don't have to do it all at once. Shorter sessions can be spread across the week — some activity is better than none.</p><div className="peek-resource-takeaway"><b>THE TAKEAWAY</b><span>Start where you are. Build a routine you can repeat.</span></div></div><div className="peek-resource-link">SOURCE: CDC.GOV / ADULT ACTIVITY ↗</div></main></div></div><span className="peek-card-label">06 / FREE RESOURCES</span><h5>Useful information, not empty filler.</h5><p>Read practical, evidence-based health and movement articles inside the free Resources tab.</p><p className="peek-resource-evidence-note">EVIDENCE STANDARD / Every resource is grounded in peer-reviewed research and includes links to its supporting sources.</p></article>
      <article className="membership-peek-card" style={{"--peek-accent":"#d8c8ff"}}><div className="peek-app-screen peek-receipts-screen"><div className="peek-app-top"><b>UBA<span> / MEMBER</span></b><span>☰</span></div><div className="peek-app-layout"><aside><b>UBA</b><i>HOME</i><i>TRAINING</i><i>PROGRESS</i><i className="on">RECEIPTS</i><i>MESSAGES</i></aside><main><small>YOUR WORK / YOUR PROOF</small><h5>THE <em>RECEIPTS.</em></h5><p>Measurements, milestones and photo comparisons — all in one place.</p><div className="peek-receipt-save"><b>＋ SAVE MEASUREMENTS</b><span>⌁</span></div><section className="peek-receipt-explore"><small>EXPLORE YOUR MEASUREMENTS</small><p>Choose any measurement to see every recorded entry over time.</p><strong>Save your first measurement snapshot to start building your graphs.</strong></section><div className="peek-receipt-history"><small>YOUR HISTORY</small><p>No measurement entries yet. Your first snapshot starts here.</p></div><section className="peek-receipt-feature"><div><b>◎</b><span><strong>PHOTO RECEIPTS</strong><small>Original uploads stay untouched. Compare matching views side by side.</small></span></div><p>Private progress photo uploads unlock with a paid coaching membership.</p></section><section className="peek-receipt-feature"><div><b>▤</b><span><strong>DEXA REPORTS</strong><small>Keep scan reports with your progress history.</small></span></div><p>DEXA report uploads are available with the Unleashed membership.</p></section></main></div></div><span className="peek-card-label">07 / RECEIPTS</span><h5>Keep the proof. See the change.</h5><p>Track weight and body measurements, view your history graphs, and compare your first, previous and newest progress photos.</p></article>
    </div>
  </section>;
}
function LockedFeatureCard({kind,onUpgrade}) {
  const content = {
    messages: {eyebrow:"COACHING / PRIVATE MESSAGES",title:"YOUR COACH. IN REACH.",copy:"A direct line to your coaching team for questions, updates, and support as you work toward your goals.",items:["Weekly message access based on your membership","Trainer replies within your tier's response window","A private conversation history"]}
  }[kind];
  return <section className="member-locked-feature"><div className="member-locked-preview"><span className="member-lock-mark"><LockKeyhole size={18}/></span><p className="eyebrow">{content.eyebrow} / LOCKED</p><h3>{content.title}</h3><p>{content.copy}</p><div className="member-preview-lines"><i/><i/><i/></div></div><div className="member-locked-copy"><span>MEMBERSHIP FEATURE</span><h4>Unlock your potential.</h4><p>{content.items.join(" · ")}</p><button className="button-primary" onClick={onUpgrade}>Compare memberships <ArrowUpRight size={15}/></button></div></section>;
}
function MemberProfilePrompt({onClick}) {
  return <div className="member-notice"><b>YOUR STARTING PROFILE</b><p>Complete your profile before using this part of your member space.</p><button className="button-outline" onClick={onClick}>Open profile <ArrowUpRight size={15}/></button></div>;
}
export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const togglePublicMenu = () => {
    if (menuOpen) {
      if (window.history.state?.ubaMenuOpen) window.history.back();
      else setMenuOpen(false);
      return;
    }
    window.history.pushState({ ...(window.history.state || {}), ubaMenuOpen: true }, "", window.location.href);
    setMenuOpen(true);
  };
  const dismissMenuForNavigation = () => {
    if (menuOpen) {
      window.history.replaceState({ ...(window.history.state || {}), ubaMenuOpen: false }, "", window.location.href);
      setMenuOpen(false);
    }
  };
  useEffect(() => {
    if (!menuOpen) return;
    const closeMenuOnBack = () => setMenuOpen(false);
    window.addEventListener("popstate", closeMenuOnBack);
    return () => window.removeEventListener("popstate", closeMenuOnBack);
  }, [menuOpen]);
  const [showTrainer, setShowTrainer] = useState(false);
  const [showTrainerOnboarding, setShowTrainerOnboarding] = useState(false);
  const [canAccessTrainer, setCanAccessTrainer] = useState(false);
  const [authRouting, setAuthRouting] = useState(false);
  const [roleCheckError, setRoleCheckError] = useState("");
  const [roleRetry, setRoleRetry] = useState(0);
  const [showMember, setShowMember] = useState(false);
  const [showConfirmationWelcome, setShowConfirmationWelcome] = useState(false);
  const emailConfirmationCallbackRef = useRef(new URLSearchParams(window.location.hash.slice(1)).get("type") === "signup" || new URLSearchParams(window.location.search).has("code"));
  const emailConfirmationHandledRef = useRef(false);
  // Preserve an explicit workspace choice across Supabase auth metadata refreshes.
  const [workspaceMode, setWorkspaceMode] = useState("auto");
  const [showMembership, setShowMembership] = useState(() => window.location.hash.toLowerCase() === "#membership");
  const [showFaq, setShowFaq] = useState(false);
  const [showTrainerDirectory, setShowTrainerDirectory] = useState(false);
  const [memberTab, setMemberTab] = useState("home");
  const changeMemberTab = (requestedTab) => {
    const nextTab = requestedTab === "progress" ? "receipts" : requestedTab;
    if (!MEMBER_TABS.has(nextTab)) return;
    try { if (user?.id) window.localStorage.setItem("uba:last-member-tab:" + user.id, nextTab); } catch {}
    if (user?.id) supabase.auth.updateUser({ data: { last_member_tab: nextTab } }).then(({ error: saveError }) => {
      if (saveError) console.warn("Could not sync the last member page to the account:", saveError.message);
    });
    if (nextTab === memberTab) return;
    window.history.pushState({ ubaMemberSpace: true, ubaMemberTab: nextTab }, "", window.location.href);
    setMemberTab(nextTab);
  };

  useEffect(() => {
    if (!showMember) return;
    window.history.replaceState({ ...(window.history.state || {}), ubaMemberSpace: true, ubaMemberTab: memberTab }, "", window.location.href);
    const restorePreviousTab = (event) => {
      if (event.state?.ubaMemberSpace && event.state?.ubaMemberTab) {
        const restoredTab = event.state.ubaMemberTab === "progress" ? "receipts" : event.state.ubaMemberTab;
        try { if (user?.id) window.localStorage.setItem("uba:last-member-tab:" + user.id, restoredTab); } catch {}
        setMemberTab(restoredTab);
      } else {
        setShowMember(false);
      }
    };
    window.addEventListener("popstate", restorePreviousTab);
    return () => window.removeEventListener("popstate", restorePreviousTab);
  }, [showMember]);
  const [modal, setModal] = useState("");
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("signup");
  const [showTerms, setShowTerms] = useState(false);
  const authSubmitLock = useRef(false);
  const [signupRequestedEmail, setSignupRequestedEmail] = useState("");
    const [auth, setAuth] = useState({ display_name: "", email: "", phone: "", password: "", trainer_contact_consent: false, terms_accepted: false });
  const [intake, setIntake] = useState(emptyIntake);
  const [membership, setMembership] = useState(null);
  const [messagingConsent, setMessagingConsent] = useState(false);
  const [hasIntake, setHasIntake] = useState(false);
  const [hasPaidIntake, setHasPaidIntake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [themeColor, setThemeColor] = useState("lavender");
  const [showPasskeyOnboarding, setShowPasskeyOnboarding] = useState(false);

  // A customer can return from Stripe Checkout with the browser Back button.
  // Clear the redirect loading state when the app is restored from the browser cache.
  useEffect(() => {
    const restoreCheckoutState = () => setBusy(false);
    const restoreWhenVisible = () => {
      if (document.visibilityState === "visible") setBusy(false);
    };
    window.addEventListener("pageshow", restoreCheckoutState);
    document.addEventListener("visibilitychange", restoreWhenVisible);
    return () => {
      window.removeEventListener("pageshow", restoreCheckoutState);
      document.removeEventListener("visibilitychange", restoreWhenVisible);
    };
  }, []);

  const handleEmailConfirmationReturn = (confirmedUser) => {
    if (!emailConfirmationCallbackRef.current || emailConfirmationHandledRef.current || !confirmedUser?.id || !confirmedUser?.email_confirmed_at) return;
    emailConfirmationHandledRef.current = true;
    emailConfirmationCallbackRef.current = false;
    const welcomeKey = "uba:email-confirmation-welcome:" + confirmedUser.id;
    let alreadyWelcomed = false;
    try {
      alreadyWelcomed = window.localStorage.getItem(welcomeKey) === "1";
      if (!alreadyWelcomed) window.localStorage.setItem(welcomeKey, "1");
      window.localStorage.removeItem("uba:pending-passkey-onboarding:" + confirmedUser.id);
    } catch {}
    window.history.replaceState(window.history.state || {}, "", window.location.pathname);
    if (alreadyWelcomed) return;
    setWorkspaceMode("member");
    setMemberTab("home");
    setShowPasskeyOnboarding(false);
    setShowConfirmationWelcome(true);
    setShowTrainer(false);
    setShowTrainerOnboarding(false);
    setShowMember(false);
    setShowMembership(false);
    setShowFaq(false);
    setShowTrainerDirectory(false);
    setModal("");
  };

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!alive) return;
      if (sessionError) setError(sessionError.message);
      const signedInUser = data.session?.user ?? null;
      if (signedInUser) { handleEmailConfirmationReturn(signedInUser); setAuthRouting(true); }
      setUser(signedInUser);
      setThemeColor(memberThemes.some(option=>option.id===signedInUser?.user_metadata?.theme_color)?signedInUser.user_metadata.theme_color:"lavender");
      if (!signedInUser) setAuthRouting(false);
    }).catch((sessionFailure) => {
      if (!alive) return;
      setError(sessionFailure?.message || "We couldn't restore your sign-in session. Please refresh and try again.");
      setAuthRouting(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user?.id) {
        handleEmailConfirmationReturn(session.user);
        try {
          const key = "uba:pending-passkey-onboarding:" + session.user.id;
          if (window.localStorage.getItem(key) === "1") {
            window.localStorage.removeItem(key);
            setShowPasskeyOnboarding(true);
          }
        } catch {}
      }
      setUser(session?.user ?? null);
      setThemeColor(memberThemes.some(option=>option.id===session?.user?.user_metadata?.theme_color)?session.user.user_metadata.theme_color:"lavender");
      if (session?.user) setAuthRouting(true);
      if (!session?.user) {
        setWorkspaceMode("auto");
        setAuthRouting(false);
        setShowTrainer(false);
        setShowTrainerOnboarding(false);
        setShowMember(false);
        setMembership(null);
        setHasIntake(false);
        setHasPaidIntake(false);
        setIntake(emptyIntake);
      }
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setCanAccessTrainer(false);
    setRoleCheckError("");
    if (!user) { setAuthRouting(false); return () => { alive = false; }; }
    setAuthRouting(true);
    const checkRole = async () => {
      try {
        const { data, error: roleError } = await supabase.rpc("get_my_app_roles");
        if (!alive) return;
        if (roleError) throw roleError;
        const isTrainer = (data || []).some(row => ["trainer","master_trainer"].includes(row.role));
        const isMasterTrainer = (data || []).some(row => row.role === "master_trainer");
        setCanAccessTrainer(isTrainer);
        let needsTrainerProfile = false;
        if (isTrainer && !isMasterTrainer) {
          const { data: publicProfile, error: profileError } = await supabase
            .from("trainer_public_profiles").select("status").eq("user_id", user.id).maybeSingle();
          if (profileError) throw profileError;
          needsTrainerProfile = !publicProfile || publicProfile.status !== "approved";
        }
        setShowTrainerOnboarding(needsTrainerProfile);
        const useMemberWorkspace = workspaceMode === "member" || (workspaceMode === "auto" && !isTrainer);
        setShowTrainer(!needsTrainerProfile && !useMemberWorkspace && isTrainer);
        setShowMember(!needsTrainerProfile && useMemberWorkspace);
        if (!isTrainer) setMemberTab(showPasskeyOnboarding ? "profile" : savedMemberTab(user));
        setShowMembership(false);
        setAuthRouting(false);
      } catch (roleFailure) {
        if (!alive) return;
        setShowTrainer(false);
        setShowMember(false);
        setRoleCheckError(roleFailure?.message || "Your account role could not be verified. Please try again.");
        setAuthRouting(false);
      }
    };
    checkRole();
    return () => { alive = false; };
  }, [user, roleRetry, workspaceMode, showPasskeyOnboarding]);

  useEffect(() => {
    if (!user || (canAccessTrainer && workspaceMode !== "member")) return;
    let alive = true;
    const refreshMemberAccess = async () => {
      try {
        const [accessResult, intakeResult, paidIntakeResult] = await Promise.all([
          supabase.rpc("get_my_member_access_details"),
          supabase.rpc("get_my_member_intake"),
          supabase.rpc("get_my_paid_coaching_intake")
        ]);
        if (!alive) return;
        if (accessResult.error) throw accessResult.error;
        if (intakeResult.error) throw intakeResult.error;
        if (paidIntakeResult.error) throw paidIntakeResult.error;
        setMembership(accessResult.data?.[0] ?? null);
        const paidAccess=Boolean(accessResult.data?.[0]?.is_paid && accessResult.data?.[0]?.membership_status==="active");
        const paidRecord=paidIntakeResult.data && typeof paidIntakeResult.data==="object" ? paidIntakeResult.data : null;
        const paidComplete=Boolean(paidAccess && paidRecord?.status==="submitted" && paidRecord?.safety_review_acknowledged===true);
        setHasPaidIntake(paidComplete);
        // Coaching intake is a reminder inside Profile, never a gate that blocks member tabs.
        setMessagingConsent(Boolean(accessResult.data?.[0]?.messaging_consent));
        if (intakeResult.data?.[0]) {
          setIntake({ ...emptyIntake, ...intakeResult.data[0] });
          setHasIntake(true);
        } else {
          setHasIntake(false);
        }
      } catch (refreshFailure) {
        if (alive) setError(refreshFailure?.message || "We couldn't refresh your member details. Please try again.");
      }
    };
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") refreshMemberAccess(); };
    refreshMemberAccess();
    window.addEventListener("focus", refreshMemberAccess);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      alive = false;
      window.removeEventListener("focus", refreshMemberAccess);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [user, canAccessTrainer, workspaceMode]);

  async function installApp() { if (!installPrompt) return; await installPrompt.prompt(); await installPrompt.userChoice; setInstallPrompt(null); }

  async function updateThemeColor(nextColor) {
    if (!memberThemes.some(option=>option.id===nextColor) || nextColor===themeColor) return;
    const previousColor=themeColor;
    setThemeColor(nextColor); setBusy(true); setError(""); setMessage("");
    try {
      const { data, error: themeError } = await supabase.auth.updateUser({ data: { theme_color: nextColor } });
      if (themeError) throw themeError;
      if (data?.user) setUser(data.user);
      setMessage("Your appearance preference has been saved.");
    } catch (themeFailure) {
      setThemeColor(previousColor);
      setError(themeFailure?.message || "We could not save your appearance preference. Please try again.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    const restorePublicPage = (event) => {
      if (event.state?.ubaPublicMembership) {
        setShowMembership(true);
      } else {
        setShowMembership(false);
      }
    };
    window.addEventListener("popstate", restorePublicPage);
    return () => window.removeEventListener("popstate", restorePublicPage);
  }, []);

  const openTrainerWorkspace = () => {
    setWorkspaceMode("trainer");
    window.history.pushState({ ubaTrainerWorkspace: true }, "", window.location.href);
    setShowTrainer(true);
    setShowMember(false);
    setShowMembership(false);
    setMenuOpen(false);
  };

  useEffect(() => {
    const restoreTrainerEntry = (event) => {
      if (!event.state?.ubaTrainerWorkspace) setShowTrainer(false);
    };
    window.addEventListener("popstate", restoreTrainerEntry);
    return () => window.removeEventListener("popstate", restoreTrainerEntry);
  }, []);

  const openMemberWorkspace = () => {
    setWorkspaceMode("member");
    window.history.pushState({ ubaMemberEntry: true, ubaMemberSpace: true, ubaMemberTab: "home" }, "", window.location.href);
    setShowMember(true);
    setShowTrainer(false);
    setShowMembership(false);
    setMemberTab(savedMemberTab(user));
    setMenuOpen(false);
  };

  const openMemberProfile = () => {
    setWorkspaceMode("member");
    window.history.pushState({ ubaMemberEntry: true, ubaMemberSpace: true, ubaMemberTab: "profile" }, "", window.location.href);
    setShowMember(true);
    setShowTrainer(false);
    setShowMembership(false);
    setMemberTab("profile");
    setMenuOpen(false);
  };

  const openJoin = () => {
    setError("");
    setMessage("");
    if (user && canAccessTrainer) openTrainerWorkspace();
    else if (user) openMemberWorkspace();
    else { window.history.pushState({ ubaAuthModal: true, ubaAuthMode: "signup" }, "", window.location.pathname + window.location.search + "#signup"); setAuthMode("signup"); setModal("auth"); }
  };

  const openFaq = () => {
    window.history.pushState({ ubaPublicFaq: true }, "", window.location.pathname + window.location.search + "#faq");
    setShowTrainer(false); setShowMember(false); setShowMembership(false); setShowFaq(true);
    setMenuOpen(false); setModal(""); window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openMembership = () => {
    window.history.pushState({ ubaPublicMembership: true }, "", window.location.pathname + window.location.search + "#membership");
    setError("");
    setMessage("");
    setShowTrainer(false);
    setShowMember(false);
    setShowMembership(true);
    setShowFaq(false);
    setMenuOpen(false);
    setModal("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeAuthModal = () => { if (window.history.state?.ubaAuthModal) window.history.back(); else setModal(""); };

  const openLogin = () => {
    window.history.pushState({ ubaAuthModal: true, ubaAuthMode: "login" }, "", window.location.pathname + window.location.search + "#login");
    setError("");
    setMessage("");
    setAuthMode("login");
    setModal("auth");
  };

  useEffect(() => {
    const restoreLandingNavigation = () => {
      const hash = window.location.hash.toLowerCase();
      const state = window.history.state || {};
      if (hash === "#login" || hash === "#signup") {
        setAuthMode(hash === "#login" ? "login" : "signup");
        setModal("auth");
      } else {
        setModal("");
      }
      setShowMembership(hash === "#membership");
      setShowFaq(hash === "#faq");
      if (!state.ubaMemberEntry && !state.ubaMemberSpace) setShowMember(false);
      if (!state.ubaTrainerWorkspace) setShowTrainer(false);
    };
    window.addEventListener("popstate", restoreLandingNavigation);
    window.addEventListener("hashchange", restoreLandingNavigation);
    return () => {
      window.removeEventListener("popstate", restoreLandingNavigation);
      window.removeEventListener("hashchange", restoreLandingNavigation);
    };
  }, []);

  async function submitAuth(event) {
    event.preventDefault();
    if (authSubmitLock.current) return;
    const normalizedSignupEmail = auth.email.trim().toLowerCase();
    if (authMode === "signup" && signupRequestedEmail === normalizedSignupEmail) return;
    authSubmitLock.current = true;
    setBusy(true); setError(""); setMessage("");
    try {
      if (authMode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: auth.email.trim(),
          password: auth.password,
          options: { emailRedirectTo: "https://unboundathletics.it.com/", data: { display_name: auth.display_name.trim(), phone_number: auth.phone.trim() || null, trainer_contact_consent: Boolean(auth.trainer_contact_consent), terms_accepted: true, terms_version: "2026-12-30-v1", terms_accepted_at: new Date().toISOString() } }
        });
        if (signUpError) throw signUpError;
        if (data.user?.id) {
          setSignupRequestedEmail(normalizedSignupEmail);
          try { window.localStorage.setItem("uba:pending-passkey-onboarding:" + data.user.id, "1"); } catch {}
        }
        if (data.session && auth.trainer_contact_consent) { const { error: consentError } = await supabase.rpc("set_my_messaging_consent", { p_consent: true }); if (consentError) throw consentError; setMessagingConsent(true); }
        if (data.session) {
          setAuthRouting(true);
          setUser(data.user);
          setModal("");
          setShowPasskeyOnboarding(true);
          setMemberTab("profile");
          setMessage("Your free account is ready. Complete your starting profile below.");
        } else {
          setMessage("We sent your confirmation email. Please check your inbox and your spam/junk folder. If it is not there after a few minutes, check that your email address was entered correctly and try signing up again or contact support. After confirming, come back and sign in to finish your member profile.");
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: auth.email.trim(),
          password: auth.password
        });
        if (signInError) throw signInError;
        if (data.user?.user_metadata?.trainer_contact_consent === true) { const { error: consentError } = await supabase.rpc("set_my_messaging_consent", { p_consent: true }); if (consentError) throw consentError; setMessagingConsent(true); }
        setAuthRouting(true);
        setUser(data.user);
        setModal("");
        setMemberTab(savedMemberTab(data.user));
        setMessage("You are signed in.");
      }
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    } finally {
      authSubmitLock.current = false;
      setBusy(false);
    }
  }

  async function signInWithPasskey() {
    setBusy(true); setError(""); setMessage("");
    try { if (!supabase.auth.signInWithPasskey) throw new Error("Passkey sign-in is unavailable in this browser. Please use your password."); const { data, error: passkeyError } = await supabase.auth.signInWithPasskey(); if (passkeyError) throw passkeyError; setAuthRouting(true); setUser(data.user); setModal(""); setMemberTab(savedMemberTab(data.user)); setMessage("You are signed in."); } catch (e) { setError(e.message || "Passkey sign-in failed. Please try again or use your password."); } finally { setBusy(false); }
  }

  async function updateMessagingConsent(nextValue) {
    setBusy(true); setError("");
    try {
      const { error: consentError } = await supabase.rpc("set_my_messaging_consent", { p_consent: nextValue });
      if (consentError) throw consentError;
      setMessagingConsent(nextValue);
      setMembership(current => current ? { ...current, messaging_consent: nextValue } : current);
    } catch (consentFailure) {
      setError(consentFailure?.message || "We couldn't update your contact preference. Please try again.");
    } finally { setBusy(false); }
  }

  async function saveIntake(event) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: saveError } = await supabase.rpc("save_my_member_intake", {
        p_age_years: Number(intake.age_years),
        p_gender: intake.gender,
        p_current_weight: Number(intake.current_weight),
        p_weight_unit: intake.weight_unit,
        p_height_inches: Number(intake.height_inches),
        p_goals: intake.goals.trim()
      });
      if (saveError) throw saveError;
      setHasIntake(true);
      setMessage("Your starting profile has been saved.");
    } catch (e) {
      setError(e.message || "We couldn't save your profile. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function startCheckout(planCode) {
    setBusy(true); setError(""); setMessage("");
    try {
      const { data, error: checkoutError } = await supabase.functions.invoke("checkout-subscription", { body: { plan_code: planCode } });
      if (checkoutError) throw checkoutError;
      if (!data?.url) throw new Error(data?.error || "Stripe did not return a checkout link. Please try again.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e.message || "We couldn't start checkout. Please try again.");
      setBusy(false);
    }
  }

  async function openBillingPortal() {
    setBusy(true); setError(""); setMessage("");
    try {
      const { data, error: portalError } = await supabase.functions.invoke("create-billing-portal");
      if (portalError) throw portalError;
      if (!data?.url) throw new Error(data?.error || "Stripe did not return a billing link. Please try again.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e.message || "We couldn't open billing. Please try again.");
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true); setError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      setModal(""); setMessage("You have signed out.");
    } catch (signOutFailure) {
      setError(signOutFailure?.message || "We couldn't sign you out. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#home" aria-label="Unbound Athletics home">
          <span className="brand-logo">Unbound</span><span className="brand-athletics">ATHLETICS</span>
        </a>
        <nav id="primary-navigation" aria-label="Primary navigation" className={menuOpen ? "nav open" : "nav"}>
          {nav.map(item => <a key={item} href={item==="Membership"?"#membership":item==="FAQ"?"#faq":item==="My Profile"?"#my-profile":`#${item.toLowerCase().replaceAll(" ", "-")}`} onClick={e => { dismissMenuForNavigation(); if(item==="Membership"){e.preventDefault();setShowTrainerDirectory(false);openMembership();} else if(item==="FAQ"){e.preventDefault();setShowTrainerDirectory(false);openFaq();} else if(item==="My Profile"){e.preventDefault();if(user)openMemberProfile();else openLogin();} else if(item==="Meet the trainers"){e.preventDefault();setShowMembership(false);setShowFaq(false);setShowTrainerDirectory(true);} else {setShowMembership(false);setShowFaq(false);setShowTrainerDirectory(false);} }}>{item}</a>)}
          {canAccessTrainer && <button className="nav-login trainer-preview-link" onClick={() => { openMemberWorkspace(); }}>Member site preview <ArrowUpRight size={15}/></button>}
          {user
            ? <div className={canAccessTrainer ? "trainer-account-actions" : "account-nav-actions"}><button className="nav-login" onClick={() => { if (canAccessTrainer) openTrainerWorkspace(); else openMemberWorkspace(); setMenuOpen(false); }}>{canAccessTrainer ? "Trainer workspace" : "My account"} <UserRound size={15}/></button>{!canAccessTrainer && <button className="nav-login" onClick={openMemberProfile}>My profile <UserRound size={15}/></button>}{canAccessTrainer && <button className="nav-login trainer-logout-link" onClick={() => { setMenuOpen(false); signOut(); }} disabled={busy}><LogOut size={15}/> Log out</button>}</div>
            : <div className="nav-auth-actions"><button className="nav-login" onClick={() => { dismissMenuForNavigation(); openLogin(); }}>Member login <ArrowUpRight size={15}/></button><button className="nav-signup" onClick={() => { dismissMenuForNavigation(); openJoin(); }}>Sign up <ArrowUpRight size={15}/></button></div>}
        </nav>
        <button className="mobile-menu" type="button" aria-label="Toggle navigation" aria-controls="primary-navigation" aria-expanded={menuOpen} onClick={togglePublicMenu}>{menuOpen ? <X/> : <Menu/>}</button>
      </header>

      {showConfirmationWelcome ? <ConfirmationWelcome onContinue={() => setShowConfirmationWelcome(false)} /> : authRouting && user ? <section className="member-shell" aria-live="polite"><div className="member-page"><p className="eyebrow">UNBOUND ATHLETICS / SECURE ACCESS</p><h2>OPENING YOUR WORKSPACE.</h2></div></section> : roleCheckError && user ? <section className="member-shell" aria-live="polite"><div className="member-page"><p className="eyebrow">UNBOUND ATHLETICS / SECURE ACCESS</p><h2>WE COULDN'T VERIFY YOUR ACCESS.</h2><p>Your account is still signed in, but we couldn't safely determine which workspace it should open. No workspace access has been granted. Check your connection and try again.</p><p className="form-error">{roleCheckError}</p><button className="button-primary" onClick={() => setRoleRetry(value => value + 1)}>Retry access check <ArrowUpRight size={15}/></button></div></section> : showTrainerOnboarding && user ? <TrainerProfileOnboarding user={user} onSignOut={signOut} onRefresh={() => setRoleRetry(value => value + 1)} /> : showTrainer && user ? <CoachWorkspace onBack={() => setShowTrainer(false)} /> : showMember && user ? <MemberPortal user={user} membership={membership} intake={intake} setIntake={setIntake} hasIntake={hasIntake} hasPaidIntake={hasPaidIntake} onPaidIntakeComplete={() => { setHasPaidIntake(true); changeMemberTab("profile"); }} busy={busy} error={error} message={message} memberTab={memberTab} setMemberTab={changeMemberTab} onSaveIntake={saveIntake} onSignOut={signOut} messagingConsent={messagingConsent} onMessagingConsent={updateMessagingConsent} onCheckout={startCheckout} onManageBilling={openBillingPortal} installPrompt={installPrompt} onInstall={installApp} onBack={openTrainerWorkspace} themeColor={themeColor} onThemeChange={updateThemeColor} showPasskeyOnboarding={showPasskeyOnboarding && !(canAccessTrainer && workspaceMode === "member")} onPasskeyOnboardingClose={()=>setShowPasskeyOnboarding(false)} previewMode={canAccessTrainer && workspaceMode === "member"} /> : !showMembership && !showFaq && !showTrainerDirectory ? <>
      <section className="hero" id="home">
        <div className="hero-noise"/>
        <div className="hero-copy">
          <p className="eyebrow"><span className="pulse"/> TRAINING WITHOUT THE TEMPLATE</p>
          <h1>BUILT BY<br/><em>WHAT'S</em><br/>POSSIBLE.</h1>
          <p className="hero-sub">Your body isn't a before picture.<br/>It's a capability you haven't finished discovering.</p>
          <div className="hero-actions">
            <button className="button-primary" onClick={user ? openJoin : openMembership}>{user ? "Open your member space" : "Find your starting point"} <ArrowUpRight size={17}/></button>
            <a className="text-link" href="#the-approach">Our approach <span>↓</span></a>
          </div>
        </div>
        <aside className="hero-side"><div className="side-index">01 / 04</div><div className="side-line"/><p>STRENGTH<br/>ISN'T ONE<br/>SHAPE.</p><span className="side-coordinate">EST. TO MOVE YOU FORWARD</span></aside>
        <div className="hero-bottom"><span>UNBOUND ATHLETICS®</span><span>TRAIN FOR YOURSELF. NOT THE MIRROR.</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>

      <section className="manifesto section" id="the-approach">
        <div className="section-tag">[ 01 — THE APPROACH ]</div>
        <div className="manifesto-content"><p className="eyebrow">NO FINISH LINE REQUIRED</p><h2>LESS ABOUT<br/>HOW YOU <span>LOOK.</span><br/>MORE ABOUT<br/>WHAT YOU CAN DO.</h2>
          <div className="manifesto-foot"><p>Training should make your world bigger. More capable. More yours. We build around the person you are, the life you live, and the things you want to be able to do.</p><a href="#training" className="circle-link"><ArrowUpRight/></a></div>
        </div>
      </section>

      <section className="training section" id="training">
        <div className="section-tag">[ 02 — TRAINING ]</div>
        <div className="training-head"><p className="eyebrow">INDIVIDUAL BY DESIGN</p><h2>NO COPY.<br/><em>NO PASTE.</em></h2><p>Real coaching, built around real people. Your goals, your constraints, your progress — not somebody else's blueprint.</p></div>
        <div className="feature-grid">
          <article className="feature"><span className="feature-no">01</span><Dumbbell/><h3>TRAIN WITH INTENTION</h3><p>Individual plans with clear movements, sets, reps, loads, and room to record how it felt.</p></article>
          <article className="feature"><span className="feature-no">02</span><Activity/><h3>TRACK YOUR OWN PROGRESS</h3><p>Strength, measurements, milestones, and the changes that matter to you. No single number tells the whole story.</p></article>
          <article className="feature"><span className="feature-no">03</span><MoveUpRight/><h3>KEEP LEARNING</h3><p>Practical resources and recipes to support the work outside the gym, too.</p></article>
        </div>
      </section>

      <section className="resources section" id="resources">
        <div className="section-tag">[ 03 — RESOURCES ]</div>
        <div className="resource-panel"><div><p className="eyebrow">A PLACE TO START</p><h2>KNOWLEDGE<br/>IS PART OF<br/><em>THE WORK.</em></h2></div><div className="resource-copy"><p>Useful information shouldn't be locked behind a transformation story. Free member resources will be available after you create an account and sign in.</p><div className="brand-promise"><p>Free the info. Earn the coaching.</p><span>Resources are free. Coaching is paid.</span></div><button className="button-outline" onClick={openMembership}>Explore membership <ArrowUpRight size={16}/></button></div><span className="resource-stamp">U/A<br/>FIELD<br/>NOTES</span></div>
      </section>

      </> : null}

      {showTrainerDirectory && <section className="faq-page section meet-trainers-page" id="meet-the-trainers">
        <div className="section-tag">[ 02 — MEET THE TRAINERS ]</div>
        <div className="faq-page-head"><p className="eyebrow">THE PEOPLE BEHIND THE PROGRAMMING</p><h1>MEET YOUR<br/><em>TRAINERS.</em></h1><p>Get to know the coaches who help make Unbound Athletics personal.</p></div>
        <PublicTrainerDirectory />
        <button className="button-outline" onClick={()=>{setShowTrainerDirectory(false);window.location.hash="home";}}>Back to site <ArrowUpRight size={16}/></button>
      </section>}

      {showFaq && <section className="faq-page section" id="faq">
        <div className="section-tag">[ 05 — FREQUENTLY ASKED QUESTIONS ]</div>
        <div className="faq-page-head"><p className="eyebrow">GOOD QUESTIONS. STRAIGHT ANSWERS.</p><h1>THE <em>FAQ.</em></h1><p>What to know about training, memberships, coaching, and getting started with Unbound Athletics.</p></div>
        <div className="faq-list">
          <article><p className="eyebrow">GETTING STARTED</p><h2>How do I get started?</h2><p>Choose the membership that fits what you need, create an account, and complete your starting profile. Your coach can use that information to understand your goals, schedule, and training experience.</p></article>
          <article><h2>Do I need to be experienced to join?</h2><p>No. Training is built around your current ability, goals, and circumstances. You do not need to arrive already knowing how to do everything.</p></article>
          <article><h2>Can I use the free membership?</h2><p>Yes. The Entry gives you an account and access to free member resources, food and water logs, and personal workout logging. It does not include an assigned coach or trainer messaging.</p></article>
          <article><p className="eyebrow">MEMBERSHIPS & BILLING</p><h2>What is included in a paid membership?</h2><p>Paid tiers add different levels of coaching support, assigned training plans, trainer messaging, check-ins, and tracking features. Compare the membership chart for the exact features in each tier.</p></article>
          <article><h2>How are memberships billed?</h2><p>Paid memberships are billed monthly through Stripe. You can manage your payment method and eligible subscription changes through your billing portal.</p></article>
          <article><h2>Can I change my membership later?</h2><p>Eligible subscription changes can be managed through your billing portal. If you need help understanding which tier is right for you, contact a trainer before changing.</p></article>
          <article><p className="eyebrow">COACHING & TRAINING</p><h2>Can I request a specific trainer?</h2><p>Yes. You can tell us which trainer you would prefer. Trainer requests are reviewed by the master trainer, who makes the final assignment.</p></article>
          <article><h2>How do trainer messages and response times work?</h2><p>Messaging access and response targets depend on your membership tier. Your membership comparison shows the weekly messaging allowance and target response time for each paid tier.</p></article>
          <article><h2>Do I have to follow my workout plan exactly?</h2><p>Your plan is a guide built around your goals. Record your sets, reps, loads, and notes, and communicate with your coach when something needs adjusting.</p></article>
          <article><p className="eyebrow">ACCOUNT & SUPPORT</p><h2>Are my resources available without an account?</h2><p>Free member resources are available after you create an account and sign in. The membership comparison and this FAQ page are public.</p></article>
          <article><h2>How do I get help with my account or membership?</h2><p>Use the coaching contact option or reach out to your assigned trainer from your member space. For billing changes, use the Stripe billing portal.</p></article>
        </div>
        <div className="faq-page-cta"><p className="eyebrow">STILL HAVE QUESTIONS?</p><h2>LET US GET YOU<br/><em>POINTED RIGHT.</em></h2><button className="button-primary" onClick={openJoin}>Get started <ArrowUpRight size={16}/></button><button className="button-outline" onClick={openMembership}>Compare memberships <ArrowUpRight size={16}/></button></div>
      </section>}

      {showMembership && <section className="membership section" id="membership"><div className="section-tag">[ 03 — MEMBERSHIP ]</div><MembershipOptions membership={user?membership:null} busy={busy} error={error} message={message} onCheckout={code=>user?startCheckout(code):openJoin()} onManageBilling={openBillingPortal} onRequestUpgrade={openJoin} onFreeSignup={openJoin}/><button className="button-outline" onClick={()=>window.history.back()}>Back to site <ArrowUpRight size={15}/></button></section>}

      {!showMembership && !showFaq && !showTrainerDirectory && !showMember && !showTrainer && <><section className="closing"><p className="eyebrow">YOUR BODY. YOUR TERMS.</p><h2>FIND OUT<br/>WHAT YOU'RE<br/><em>CAPABLE OF.</em></h2><button className="button-primary" onClick={openJoin}>Start here <ArrowUpRight size={17}/></button></section>
      <footer><a className="wordmark" href="#home" aria-label="Unbound Athletics home"><span className="brand-logo">Unbound</span><span className="brand-athletics">ATHLETICS</span></a><span>BUILT AROUND CAPABILITY.</span><span>© 2026 UNBOUND ATHLETICS</span><a href="https://www.instagram.com/" aria-label="Instagram"><Camera size={18}/></a></footer></>}

      {modal === "auth" && <div className="modal-backdrop" onClick={closeAuthModal}><section className="modal auth-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={closeAuthModal}><X/></button>
        <p className="eyebrow">{authMode === "signup" ? "FREE MEMBER ACCESS" : "MEMBER ACCESS"}</p>
        <h2>{authMode === "signup" ? "MAKE YOUR ACCOUNT." : "WELCOME BACK."}</h2>
        <p>{authMode === "signup" ? "Create an account to access member resources and your starting profile." : "Sign in to continue your work."}</p>
        <form className="auth-form" onSubmit={submitAuth}>
          {authMode === "signup" && <><label>Display name<input required autoComplete="name" value={auth.display_name} onChange={e => setAuth({...auth,display_name:e.target.value})} placeholder="How should we address you?"/></label><label>Phone number <span className="field-optional">(optional)</span><input type="tel" autoComplete="tel" inputMode="tel" value={auth.phone} onChange={e => setAuth({...auth,phone:e.target.value})} placeholder="Your phone number"/></label></>}
          <label>Email<input required type="email" autoComplete="email" value={auth.email} onChange={e => setAuth({...auth,email:e.target.value})} placeholder="you@example.com"/></label>
          <label>Password<input required type="password" minLength={8} autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={auth.password} onChange={e => setAuth({...auth,password:e.target.value})} placeholder="At least 8 characters"/></label>
          {authMode === "signup" && <>
            <label className="messaging-consent"><input type="checkbox" required checked={auth.terms_accepted} onChange={e => setAuth({...auth,terms_accepted:e.target.checked})}/><span className="consent-copy"><b className="consent-optional">REQUIRED / TERMS & CONDITIONS</b>I have read and agree to the <button type="button" className="inline-terms-link" onClick={() => setShowTerms(v => !v)}>Terms & Conditions</button>. You must accept these terms to create an account.</span></label>
            {showTerms && <div className="terms-panel">
              <h3>UNBOUND ATHLETICS — TERMS & CONDITIONS</h3><p className="terms-version">Effective December 30, 2026 · Version 1.0</p>
              <h4>1. Agreement and eligibility</h4><p>By creating an account or using Unbound Athletics, you agree to these Terms. You must be at least 18 years old, or use the service only with verified parent or legal guardian consent and supervision where permitted. Provide accurate information, keep it current, and use only your own account.</p>
              <h4>2. The service</h4><p>Unbound Athletics provides fitness education, workout planning, progress and nutrition logging, messaging, resources, and coaching tools. Features depend on your membership and may change. The platform is not an emergency service or a substitute for individualized medical care.</p>
              <h4>3. Fitness and health disclaimer</h4><p>Exercise and nutrition changes carry risks, including injury or illness. Consult a qualified healthcare professional before starting or changing an exercise, nutrition, or supplement routine, especially if you have a medical condition, take medication, are pregnant, or have been inactive. Stop activity and seek care for concerning symptoms. Coaches do not diagnose, treat, or provide medical advice unless separately licensed and expressly acting in that capacity.</p>
              <h4>4. Assumption of risk</h4><p>To the extent permitted by law, you assume the ordinary and inherent risks of exercise and voluntary participation. Nothing in these Terms releases liability that cannot legally be excluded, including gross negligence, willful misconduct, or other non-waivable liability.</p>
              <h4>5. Coaching and trainer assignment</h4><p>Coaching is educational support and does not guarantee results. You may request a preferred trainer, but requests depend on availability and final assignment by the master trainer. Response targets shown in your tier are targets, not guarantees of immediate availability.</p>
              <h4>6. Accounts and acceptable use</h4><p>You are responsible for your credentials and account activity. Do not share accounts, impersonate others, harass users or trainers, upload unlawful or harmful content, interfere with the service, attempt unauthorized access, or send spam. Notify us if you suspect unauthorized access.</p>
              <h4>7. Memberships and billing</h4><p>Features and prices are shown on the membership page and at checkout. Paid memberships renew monthly until cancelled before renewal using the available billing portal or support process. Stripe processes payments under its own terms. Refunds and cancellation rights are governed by the terms shown at purchase and applicable law.</p>
              <h4>8. Your content</h4><p>You retain ownership of content you submit, including photos, measurements, logs, and messages. You grant Unbound Athletics a limited license to host, store, process, and display it only to operate and provide the service. Do not upload content you lack permission to share. Deletion requests may be subject to legal and operational retention requirements.</p>
              <h4>9. Privacy and communications</h4><p>We use account and training information to operate, maintain, and improve the services you request. Account and service messages may be sent when needed to manage your account, membership, or coaching experience. Marketing and trainer outreach consent is separate and optional; accepting these Terms does not opt you into promotional calls or texts. Message and data rates may apply to optional SMS, and you may opt out as described in a message.</p>
              <h4>10. Intellectual property</h4><p>Unbound Athletics branding, software, and training materials are owned by or licensed to Unbound Athletics. You may use them for personal, non-commercial purposes through the service. Copying, reselling, or distributing them commercially requires written permission.</p>
              <h4>11. Availability and termination</h4><p>Features may be updated, suspended, or discontinued for maintenance, security, business, or legal reasons. Accounts may be restricted or terminated for material violations, fraud, abuse, or risks to users or the service, subject to applicable law. You may stop using the service and request account closure.</p>
              <h4>12. Disclaimers and liability</h4><p>To the extent permitted by law, the service is provided as available without warranties that cannot be excluded by law. To the extent permitted by law, Unbound Athletics is not liable for indirect or consequential damages or loss of data, profits, or opportunities. Non-excludable legal rights remain unaffected.</p>
              <h4>13. Governing law and disputes</h4><p>Missouri law governs these Terms, except where mandatory consumer protection law provides otherwise. Courts located in Missouri have jurisdiction subject to rights you may have under applicable law. Please contact us first to try to resolve concerns informally.</p>
              <h4>14. Changes and contact</h4><p>We may update these Terms and communicate material changes through the service or by email. Where law requires renewed consent, we will request it. Contact: support@unboundathletics.it.com.</p>
              
            </div>}
            <label className="messaging-consent"><input type="checkbox" checked={auth.trainer_contact_consent} onChange={e => setAuth({...auth,trainer_contact_consent:e.target.checked})}/><span className="consent-copy"><b className="consent-optional">OPTIONAL / TRAINER CONTACT</b>I agree that Unbound Athletics trainers may contact me about coaching and membership options. You can leave this unchecked and change your preference later in your profile.</span></label>
          </>}
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}
          <button className="button-primary" type="submit" disabled={busy || (authMode === "signup" && signupRequestedEmail === auth.email.trim().toLowerCase())}>{busy ? <LoaderCircle className="spin" size={16}/> : null}{authMode === "signup" ? (signupRequestedEmail === auth.email.trim().toLowerCase() ? "Confirmation email requested" : "Create free account") : "Sign in with password"} <ArrowUpRight size={16}/></button>{authMode === "login" && <button type="button" className="button-outline passkey-login-button" onClick={signInWithPasskey} disabled={busy}><Fingerprint size={17}/> Sign in with passkey</button>}
        </form>
        <p className="auth-switch">{authMode === "signup" ? "Already a member?" : "New here?"} <button onClick={() => {setAuthMode(authMode === "signup" ? "login" : "signup");setError("");setMessage("");}}> {authMode === "signup" ? "Sign in" : "Create a free account"}</button></p>
        <div className="modal-note"><LockKeyhole size={16}/> Account credentials are handled by Supabase Auth.</div>
      </section></div>}

      {modal === "account" && user && <div className="modal-backdrop" onClick={() => setModal("")}><section className="modal account-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setModal("")}><X/></button>
        <p className="eyebrow">YOUR MEMBER SPACE</p><h2>YOU'RE IN.</h2>
        <p className="account-email">{user.email}</p>
        <div className="membership-strip"><span>MEMBERSHIP</span><strong>{tierDisplay(membership)} · {membership?.membership_status ?? "Checking"}</strong></div>
        {!membership?.is_paid && <label className="messaging-consent"><input type="checkbox" checked={messagingConsent} onChange={e => updateMessagingConsent(e.target.checked)} disabled={busy}/><span className="consent-copy"><b className="consent-optional">OPTIONAL / TRAINER CONTACT</b>I’m okay with Unbound Athletics trainers contacting me about coaching and membership options. You can leave this unchecked.</span></label>}
        <p className="intake-intro">{hasIntake ? "Your starting profile is saved. You can update it any time." : "A few details help us make your starting point yours."}</p>
        <form className="auth-form intake-form" onSubmit={saveIntake}>
          <div className="form-grid">
            <label>Age<input type="number" required min="13" max="110" value={intake.age_years} onChange={e => setIntake({...intake,age_years:e.target.value})}/></label>
            <label>Gender<select required value={intake.gender} onChange={e => setIntake({...intake,gender:e.target.value})}><option value="">Select</option><option>Female</option><option>Male</option><option>Transgender / transitioning</option><option>Nonbinary</option><option>Self-describe</option></select></label>
            <label>Current weight<input type="number" required min="1" step="0.1" value={intake.current_weight} onChange={e => setIntake({...intake,current_weight:e.target.value})}/></label>
            <label>Unit<select value={intake.weight_unit} onChange={e => setIntake({...intake,weight_unit:e.target.value})}><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select></label>
            <HeightPicker required value={intake.height_inches} onChange={value=>setIntake({...intake,height_inches:value})}/>
          </div>
          <label>What are you working toward?<textarea required rows="3" value={intake.goals} onChange={e => setIntake({...intake,goals:e.target.value})} placeholder="Your goals don't have to be about weight or appearance."/></label>
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}
          <button className="button-primary" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16}/> : null}{hasIntake ? "Update starting profile" : "Save starting profile"} <ArrowUpRight size={16}/></button>
        </form>
        {hasIntake && <><MemberWorkoutPanel /><MemberProgressPanel /><MemberMessagingPanel canSend={Boolean(membership?.is_paid && membership?.membership_status === "active")} /><MemberResourcePanel /></>}
        <button className="signout-button" onClick={signOut} disabled={busy}><LogOut size={15}/> Sign out</button>
      </section></div>}
    </main>
  );
}