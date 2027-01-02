import { useEffect, useState } from "react";
import { ArrowUpRight, LoaderCircle, Save, CheckCircle2 } from "lucide-react";
import { supabase } from "../lib/supabase.js";

const blank = {
  occupation: "", activity_level: "", caregiving_responsibilities: "", daily_habits: "", sleep_and_recovery: "", stress_and_lifestyle: "", daily_food_intake: "", hydration_and_beverages: "", dietary_restrictions_allergies: "",
  training_experience: "", current_routine: "", preferred_exercises: "", training_intensity: "",
  current_training_days: "", desired_training_days: "", available_training_days: [],
  performance_goals: "", target_weight: "", target_weight_unit: "lb", target_body_fat_percent: "",
  competition_goals: "", skill_goals: "", injury_history: "", current_injuries: "",
  physical_limitations: "", movement_restrictions: "", discomfort_triggers: "", medical_considerations: "", medical_conditions: "", medical_contraindications: "", surgery_history: "", medications_and_supplements: "",
  equipment_and_gym_access: "", coaching_availability: "", communication_preferences: "",
  motivation: "", accountability_preferences: "", additional_notes: "",
  measurements: {}, body_composition: {}, safety_review_acknowledged: false
};
const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const Field = ({label,children,required=false,wide=false,help}) => <div className={wide?"paid-intake-field paid-intake-wide":"paid-intake-field"}><label>{label}{required?" *":""}</label>{children}{help&&<small>{help}</small>}</div>;

export default function PaidCoachingIntake({userId,onComplete,onCheckout,planCode,onCancel}) {
  const [form,setForm] = useState(blank);
  const [busy,setBusy] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [submitted,setSubmitted] = useState(false);
  const [showFitnessAcknowledgment,setShowFitnessAcknowledgment] = useState(false);
  const [fitnessRiskAcknowledged,setFitnessRiskAcknowledged] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [uploadNotice,setUploadNotice] = useState("");
  useEffect(()=> {
    let alive=true;
    (async()=>{
      try {
        const {data,error:loadError}=await supabase.rpc("get_my_paid_coaching_intake");
        if(loadError) throw loadError;
        if(!alive) return;
        if(data && typeof data==="object") {
          setForm({...blank,...data,measurements:data.measurements||{},body_composition:data.body_composition||{},available_training_days:data.available_training_days||[]});
          const done=data.status==="submitted" && data.safety_review_acknowledged===true;
          setFitnessRiskAcknowledged(data.fitness_risk_acknowledged===true);
          setSubmitted(done);
          if(done) onComplete?.();
        }
      } catch(e) { if(alive) setError(e.message||"We couldn't load your coaching intake."); }
      finally { if(alive) setBusy(false); }
    })();
    return ()=>{alive=false;};
  },[]);
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const setNested=(group,key,value)=>setForm(current=>({...current,[group]:{...(current[group]||{}),[key]:value}}));
  const toggleDay=day=>set("available_training_days",form.available_training_days.includes(day)?form.available_training_days.filter(x=>x!==day):[...form.available_training_days,day]);
  async function uploadFiles(files,kind) {
    const selected=Array.from(files||[]);
    if(!selected.length) return;
    setUploading(true);setError("");setUploadNotice("");
    try {
      const paths=[];
      for(const file of selected) {
        if(file.size>25*1024*1024) throw new Error(file.name+" is larger than the 25 MB upload limit.");
        const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"");
        const path=userId+"/intake/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"-"+safeName;
        const {error:uploadError}=await supabase.storage.from("member-coaching-files").upload(path,file,{upsert:false,contentType:file.type});
        if(uploadError) throw uploadError;
        paths.push(path);
      }
      if(kind==="dexa") set("dexa_storage_path",paths[0]);
      else set("progress_photo_paths",[...(form.progress_photo_paths||[]),...paths]);
      setUploadNotice(kind==="dexa"?"DEXA/body-composition file uploaded privately.":"Progress photo(s) uploaded privately.");
    } catch(e) { setError(e.message||"The private upload failed. Please try again."); }
    finally { setUploading(false); }
  }
  async function save(event,submit) {
    event?.preventDefault();
    setSaving(true);setError("");setNotice("");
    try {
      if(submit) {
        const required = [
          ["occupation","Occupation"],["activity_level","Typical daily activity"],["daily_habits","Daily habits and routine"],["sleep_and_recovery","Sleep and recovery"],["daily_food_intake","Typical daily food intake"],["hydration_and_beverages","Hydration and beverages"],["dietary_restrictions_allergies","Dietary restrictions and food allergies"],
          ["training_experience","Training experience"],["current_routine","Current routine"],["training_intensity","Preferred training intensity"],
          ["injury_history","Injury history"],["current_injuries","Current injuries"],["physical_limitations","Physical limitations"],
          ["movement_restrictions","Movement restrictions"],["medical_considerations","Medical considerations"],["medical_conditions","Medical conditions"],["medical_contraindications","Medical contraindications"],["surgery_history","Surgery history"],["medications_and_supplements","Medications and supplements"],
          ["equipment_and_gym_access","Equipment and gym access"],["coaching_availability","Coaching availability"],
          ["communication_preferences","Communication preferences"],["motivation","Motivation"],["accountability_preferences","Accountability preferences"]
        ];
        const missing=required.find(([key])=>!String(form[key]??"").trim());
        if(missing) throw new Error("Please complete: "+missing[1]+". If something doesn't apply, enter “None” or “Not applicable.”");
        if(form.available_training_days.length===0) throw new Error("Choose at least one day you're available to train.");
        if(!form.safety_review_acknowledged) throw new Error("Please acknowledge the safety review before submitting.");
        if(onCheckout && !fitnessRiskAcknowledged) throw new Error("Please review and accept the Fitness Participation & Risk Acknowledgment before continuing to secure payment.");
      }
      const payload={...form,fitness_risk_acknowledged:fitnessRiskAcknowledged,fitness_acknowledgment_version:"2026-12-30-v1",fitness_acknowledged_at:fitnessRiskAcknowledged?new Date().toISOString():null,
        current_training_days:form.current_training_days===""?null:Number(form.current_training_days),
        desired_training_days:form.desired_training_days===""?null:Number(form.desired_training_days),
        target_weight:form.target_weight===""?null:Number(form.target_weight),
        target_body_fat_percent:form.target_body_fat_percent===""?null:Number(form.target_body_fat_percent)
      };
      const {error:saveError}=await supabase.rpc("save_my_paid_coaching_intake",{p_payload:payload,p_submit:submit});
      if(saveError) throw saveError;
      if(submit) { setSubmitted(true);setNotice(onCheckout?"Your intake is saved. Opening secure membership checkout…":"Your coaching intake has been submitted. Your trainer can now review your information."); if(onCheckout) await onCheckout(planCode); else onComplete?.(); }
      else setNotice("Your progress has been saved as a draft. You can return and finish later.");
    } catch(e) { setError(e.message||"We couldn't save your coaching intake. Your answers are still here; please try again."); }
    finally { setSaving(false); }
  }
  if(busy) return <section className="paid-intake-page"><LoaderCircle className="spin"/> Loading your coaching intake…</section>;
  if(onCheckout) return <section className="paid-intake-page"><header className="paid-intake-header"><p className="eyebrow">UNBOUND ATHLETICS / MEMBERSHIP CHECKOUT</p><h2>BEFORE YOU <em>BEGIN.</em></h2><p>Please review and acknowledge the fitness participation terms before continuing to secure payment. Your detailed coaching history will be completed after your membership is active.</p></header><form className="auth-form paid-intake-form" onSubmit={async event=>{event.preventDefault();setSaving(true);setError("");try{if(!fitnessRiskAcknowledged)throw new Error("Please review and accept the Fitness Participation & Risk Acknowledgment before continuing.");const payload={...form,fitness_risk_acknowledged:true,fitness_acknowledgment_version:"2026-12-30-v1",fitness_acknowledged_at:new Date().toISOString()};const {error:saveError}=await supabase.rpc("save_my_paid_coaching_intake",{p_payload:payload,p_submit:false});if(saveError)throw saveError;await onCheckout(planCode);}catch(e){setError(e.message||"We couldn't save your acknowledgment. Please try again.");setSaving(false);}}}>      <section className="paid-intake-section"><p className="eyebrow">08 / BEFORE MEMBERSHIP CHECKOUT</p><h3>FITNESS PARTICIPATION & RISK ACKNOWLEDGMENT</h3><p className="paid-intake-hint">Please review this acknowledgment and confirm before continuing to payment.</p><button type="button" className="button-outline" onClick={()=>setShowFitnessAcknowledgment(v=>!v)}>{showFitnessAcknowledgment?"Hide acknowledgment":"Read full acknowledgment"} <ArrowUpRight size={15}/></button>{showFitnessAcknowledgment&&<div className="terms-panel"><h4>Voluntary participation and medical clearance</h4><p>I voluntarily choose to participate in exercise, strength training, conditioning, nutrition education, and related activities. I am responsible for determining whether I am physically and medically able to participate. I will consult an appropriate licensed healthcare professional before beginning or changing an exercise or nutrition program if I have a health concern, injury, medical condition, take medication, am pregnant or recently postpartum, or have been advised to restrict activity. I will not treat coaching as medical clearance.</p><h4>Specific risks</h4><p>I understand physical activity carries inherent and other risks, including muscle soreness, strains, sprains, falls, joint or back injuries, aggravation of pre-existing conditions, cardiovascular events, heat-related illness, and, rarely, permanent injury or death. Risks may arise from my actions, other participants, equipment, environment, or instruction. I will work within my abilities, use equipment as intended, and stop if I experience pain, dizziness, chest discomfort, unusual shortness of breath, or other warning symptoms.</p><h4>Remote coaching and my responsibilities</h4><p>Online programming and messaging do not provide continuous supervision, verify my surroundings or technique, or replace in-person assessment. I am responsible for a safe exercise area, checking equipment, selecting appropriate loads, and asking for clarification before attempting unfamiliar movements. I will promptly inform my coach about injuries, pain, limitations, or material changes affecting training.</p><h4>Nutrition and supplements</h4><p>Food logs, calorie and macro estimates, recipes, micronutrient information, and supplement content are educational tools, not medical nutrition therapy, diagnosis, or treatment. I will verify ingredients, allergens, serving sizes, and product labels and seek qualified advice for medical dietary needs. No supplement or result is guaranteed.</p><h4>Express assumption of risk and release of ordinary negligence</h4><p>To the fullest extent permitted by Missouri law, I knowingly and voluntarily assume the ordinary and inherent risks of my participation. I specifically acknowledge and agree that Unbound Athletics and its owners, members, employees, contractors, and trainers may be released from claims alleging ordinary negligence in connection with the activities and services described here, including ordinary-negligence claims relating to exercise information, instruction, programming, coaching, or failure to warn, to the extent such a release is enforceable under applicable law. I expressly release those parties from such ordinary-negligence claims to that extent. This release does not apply to gross negligence, recklessness, intentional misconduct, or liability that cannot legally be waived. I understand this paragraph specifically addresses claims alleging negligence by the released parties and that I am giving up legal rights to the extent the law allows.</p><h4>Emergency response</h4><p>Unbound Athletics is not an emergency medical provider. In an emergency I will stop activity and contact local emergency services. I understand that emergency care may involve costs for which I am responsible as allowed by law.</p><h4>My confirmation</h4><p>I have read this acknowledgment, understand the risks and the specific release language above, have had an opportunity to ask questions, and choose to participate voluntarily. I understand that checking the box records my electronic acknowledgment.</p></div>}<label className="paid-intake-safety"><input type="checkbox" checked={fitnessRiskAcknowledged} onChange={e=>setFitnessRiskAcknowledged(e.target.checked)}/><span><strong>Required / Fitness Participation Acknowledgment *</strong><br/>I have read and understand the Fitness Participation & Risk Acknowledgment above, including the assumption of risk and release language, and voluntarily agree to it as a condition of purchasing and participating in paid coaching.</span></label></section>{error&&<p className="form-error">{error}</p>}<div className="paid-intake-actions"><button type="button" className="button-outline" onClick={onCancel} disabled={saving}>Back to membership</button><button type="submit" className="button-primary" disabled={saving||!fitnessRiskAcknowledged}>{saving?<LoaderCircle className="spin" size={16}/>:"Continue to secure payment"} <ArrowUpRight size={16}/></button></div></form></section>;
  return <section className="paid-intake-page">
    <header className="paid-intake-header"><p className="eyebrow">UNBOUND ATHLETICS / COACHING ONBOARDING</p><h2>LET'S BUILD A PLAN<br/><em>AROUND YOUR LIFE.</em></h2><p>This detailed intake gives your coaching team the context to build training around your goals, schedule, experience, and needs. Answer honestly. If a question doesn't apply, write “None” or “Not applicable.”</p><div className="paid-intake-required-note">{onCheckout?"Complete this intake before continuing to secure membership checkout. Your coach will use it to build around your real life.":"* Required before paid coaching features are unlocked."}</div></header>
    {submitted?<div className="paid-intake-success"><CheckCircle2/> Your coaching history has been submitted. Your authorized coaching team can review it from your member record. If important information changes, contact your trainer so your record can be updated.</div>:<form className="auth-form paid-intake-form" onSubmit={e=>save(e,true)}>
      <section className="paid-intake-section"><p className="eyebrow">01 / DAILY LIFE</p><h3>LIFESTYLE & RECOVERY</h3><div className="paid-intake-grid">
        <Field label="Occupation" required><input value={form.occupation} onChange={e=>set("occupation",e.target.value)} required/></Field>
        <Field label="Typical daily activity" required><select value={form.activity_level} onChange={e=>set("activity_level",e.target.value)} required><option value="">Select</option><option>Sedentary / mostly sitting</option><option>Lightly active</option><option>Moderately active</option><option>Very active / physical work</option><option>Varies day to day</option></select></Field>
        <Field label="Daily habits and routine" required wide><textarea rows="3" value={form.daily_habits} onChange={e=>set("daily_habits",e.target.value)} required placeholder="Typical weekday/weekend routine, work hours, movement, smoking/vaping or alcohol habits if relevant, and anything that affects consistency. Enter None if not applicable."/></Field>
        <Field label="Caregiving or family responsibilities" wide><textarea rows="2" value={form.caregiving_responsibilities} onChange={e=>set("caregiving_responsibilities",e.target.value)} placeholder="Anything that affects your schedule or energy?"/></Field>
        <Field label="Typical daily food intake" required wide><textarea rows="4" value={form.daily_food_intake} onChange={e=>set("daily_food_intake",e.target.value)} required placeholder="Walk us through a usual day: breakfast, lunch, dinner, snacks, approximate times and portions. Include weekends if they differ."/></Field>
        <Field label="Hydration and beverages" required wide><textarea rows="2" value={form.hydration_and_beverages} onChange={e=>set("hydration_and_beverages",e.target.value)} required placeholder="Approximate water intake, coffee/tea, energy drinks, soda and other regular beverages. Enter None if not applicable."/></Field>
        <Field label="Dietary restrictions, food allergies or intolerances" required wide><textarea rows="2" value={form.dietary_restrictions_allergies} onChange={e=>set("dietary_restrictions_allergies",e.target.value)} required placeholder="Allergies, intolerances, dietary pattern, foods avoided or cultural/religious food needs. Enter None if not applicable."/></Field>
        <Field label="Sleep and recovery" required wide><textarea rows="3" value={form.sleep_and_recovery} onChange={e=>set("sleep_and_recovery",e.target.value)} required placeholder="Typical hours, sleep quality, recovery challenges…"/></Field>
        <Field label="Stress and lifestyle" wide><textarea rows="3" value={form.stress_and_lifestyle} onChange={e=>set("stress_and_lifestyle",e.target.value)} placeholder="Current stressors or lifestyle factors that may affect training…"/></Field>
      </div></section>
      <section className="paid-intake-section"><p className="eyebrow">02 / YOUR EXPERIENCE</p><h3>TRAINING HISTORY</h3><div className="paid-intake-grid">
        <Field label="Training experience" required><select value={form.training_experience} onChange={e=>set("training_experience",e.target.value)} required><option value="">Select</option><option>Brand new</option><option>Less than 6 months</option><option>6–12 months</option><option>1–3 years</option><option>3+ years</option><option>Returning after a break</option></select></Field>
        <Field label="Preferred training intensity" required><select value={form.training_intensity} onChange={e=>set("training_intensity",e.target.value)} required><option value="">Select</option><option>Low impact / gradual</option><option>Moderate</option><option>Challenging</option><option>High intensity</option><option>Depends on the day</option></select></Field>
        <Field label="Current routine" required wide><textarea rows="3" value={form.current_routine} onChange={e=>set("current_routine",e.target.value)} required placeholder="What does a typical week of movement look like now?"/></Field>
        <Field label="Exercises or activities you enjoy" wide><textarea rows="2" value={form.preferred_exercises} onChange={e=>set("preferred_exercises",e.target.value)} placeholder="And anything you strongly dislike…"/></Field>
        <Field label="Current training days per week"><input type="number" min="0" max="7" value={form.current_training_days} onChange={e=>set("current_training_days",e.target.value)}/></Field>
        <Field label="Desired training days per week"><input type="number" min="0" max="7" value={form.desired_training_days} onChange={e=>set("desired_training_days",e.target.value)}/></Field>
        <Field label="Days available to train" required wide><div className="paid-intake-days">{days.map(day=><label key={day}><input type="checkbox" checked={form.available_training_days.includes(day)} onChange={()=>toggleDay(day)}/>{day}</label>)}</div></Field>
      </div></section>
      <section className="paid-intake-section"><p className="eyebrow">03 / WHAT YOU WANT TO DO</p><h3>GOALS & DIRECTION</h3><div className="paid-intake-grid">
        <Field label="Strength and performance goals" wide><textarea rows="3" value={form.performance_goals} onChange={e=>set("performance_goals",e.target.value)} placeholder="Strength, endurance, mobility, performance…"/></Field>
        <Field label="Competition or event goals" wide><textarea rows="2" value={form.competition_goals} onChange={e=>set("competition_goals",e.target.value)}/></Field>
        <Field label="Skills you want to develop" wide><textarea rows="2" value={form.skill_goals} onChange={e=>set("skill_goals",e.target.value)}/></Field>
        <Field label="Optional target weight"><input type="number" min="0" step="0.1" value={form.target_weight} onChange={e=>set("target_weight",e.target.value)}/></Field>
        <Field label="Weight unit"><select value={form.target_weight_unit||"lb"} onChange={e=>set("target_weight_unit",e.target.value)}><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select></Field>
        <Field label="Optional target body-fat percentage"><input type="number" min="0" max="100" step="0.1" value={form.target_body_fat_percent} onChange={e=>set("target_body_fat_percent",e.target.value)}/></Field>
      </div></section>
      <section className="paid-intake-section"><p className="eyebrow">04 / TRAIN SAFELY</p><h3>BODY, INJURIES & LIMITATIONS</h3><p className="paid-intake-hint">Share anything your trainer should know to plan safely. This is coaching context, not a medical diagnosis or substitute for medical advice.</p><div className="paid-intake-grid">
        <Field label="Injury history" required wide><textarea rows="3" value={form.injury_history} onChange={e=>set("injury_history",e.target.value)} required placeholder="Past injuries, surgeries, or recurring issues. Enter None if not applicable."/></Field>
        <Field label="Current injuries or pain" required wide><textarea rows="3" value={form.current_injuries} onChange={e=>set("current_injuries",e.target.value)} required placeholder="Current pain, symptoms, or areas that need care. Enter None if not applicable."/></Field>
        <Field label="Physical limitations" required wide><textarea rows="2" value={form.physical_limitations} onChange={e=>set("physical_limitations",e.target.value)} required/></Field>
        <Field label="Movement restrictions" required wide><textarea rows="2" value={form.movement_restrictions} onChange={e=>set("movement_restrictions",e.target.value)} required/></Field>
        <Field label="Movements or situations that cause discomfort" wide><textarea rows="2" value={form.discomfort_triggers} onChange={e=>set("discomfort_triggers",e.target.value)}/></Field>
        <Field label="Medical considerations relevant to exercise" required wide><textarea rows="3" value={form.medical_considerations} onChange={e=>set("medical_considerations",e.target.value)} required placeholder="Clinician guidance, restrictions or other considerations. Enter None if not applicable."/></Field>
        <Field label="Diagnosed or ongoing medical conditions" required wide><textarea rows="3" value={form.medical_conditions} onChange={e=>set("medical_conditions",e.target.value)} required placeholder="List any current or past conditions relevant to exercise, nutrition or recovery. Include None if not applicable."/></Field>
        <Field label="Medical contraindications or exercise restrictions" required wide><textarea rows="3" value={form.medical_contraindications} onChange={e=>set("medical_contraindications",e.target.value)} required placeholder="Anything a healthcare professional has advised you not to do, warning symptoms, or activities to avoid. Enter None if not applicable."/></Field>
        <Field label="Surgery history" required wide><textarea rows="3" value={form.surgery_history} onChange={e=>set("surgery_history",e.target.value)} required placeholder="Past or upcoming surgeries, approximate dates and any ongoing restrictions. Enter None if not applicable."/></Field>
        <Field label="Medications and supplements" required wide><textarea rows="3" value={form.medications_and_supplements} onChange={e=>set("medications_and_supplements",e.target.value)} required placeholder="List current medications and supplements, and note anything that may affect exercise, appetite, hydration or recovery. Enter None if not applicable."/></Field>
      </div></section>
      <section className="paid-intake-section"><p className="eyebrow">05 / STARTING METRICS</p><h3>MEASUREMENTS & BODY COMPOSITION</h3><p className="paid-intake-hint">Optional. You can leave any measurement blank. Weight, body-fat percentage, and measurements are tracked separately.</p><div className="paid-intake-grid">
        {["bust","under_bust","waist","hips","thigh","bicep","neck","calf"].map(key=><Field key={key} label={key.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase())+" (inches)"}><input type="number" min="0" step="0.1" value={form.measurements?.[key]??""} onChange={e=>setNested("measurements",key,e.target.value===""?"":Number(e.target.value))}/></Field>)}
        <Field label="Body-fat percentage"><input type="number" min="0" max="100" step="0.1" value={form.body_composition?.body_fat_percent??""} onChange={e=>setNested("body_composition","body_fat_percent",e.target.value===""?"":Number(e.target.value))}/></Field>
        <Field label="DEXA or body-composition notes" wide><textarea rows="2" value={form.body_composition?.notes??""} onChange={e=>setNested("body_composition","notes",e.target.value)} placeholder="Optional notes about a recent scan or assessment…"/></Field>
        <Field label="Optional DEXA or body-composition report" wide help="Private PDF or image upload, up to 25 MB."><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e=>uploadFiles(e.target.files,"dexa")} disabled={uploading}/>{form.dexa_storage_path&&<small>File uploaded and stored privately.</small>}</Field>
        <Field label="Optional progress photos" wide help="Private JPEG, PNG, or WebP images, up to 25 MB each."><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>uploadFiles(e.target.files,"photos")} disabled={uploading}/>{form.progress_photo_paths?.length>0&&<small>{form.progress_photo_paths.length} private photo file(s) uploaded.</small>}</Field>
      </div></section>
      <section className="paid-intake-section"><p className="eyebrow">06 / HOW WE COACH</p><h3>COACHING PREFERENCES</h3><div className="paid-intake-grid">
        <Field label="Equipment and gym access" required wide><textarea rows="2" value={form.equipment_and_gym_access} onChange={e=>set("equipment_and_gym_access",e.target.value)} required placeholder="Home equipment, gym membership, available equipment…"/></Field>
        <Field label="Coaching availability" required wide><textarea rows="2" value={form.coaching_availability} onChange={e=>set("coaching_availability",e.target.value)} required placeholder="Best days and times for check-ins or communication…"/></Field>
        <Field label="Communication preferences" required><select value={form.communication_preferences} onChange={e=>set("communication_preferences",e.target.value)} required><option value="">Select</option><option>In-app messages</option><option>Email</option><option>Either is fine</option><option>Discuss with my trainer</option></select></Field>
        <Field label="What motivates you?" required wide><textarea rows="2" value={form.motivation} onChange={e=>set("motivation",e.target.value)} required/></Field>
        <Field label="Accountability preferences" required wide><textarea rows="2" value={form.accountability_preferences} onChange={e=>set("accountability_preferences",e.target.value)} required placeholder="What kind of support helps you stay consistent?"/></Field>
      </div></section>

      <section className="paid-intake-section"><p className="eyebrow">07 / FINAL DETAILS</p><h3>ANYTHING ELSE?</h3><Field label="Private notes for your coaching team" wide><textarea rows="5" value={form.additional_notes} onChange={e=>set("additional_notes",e.target.value)} placeholder="Anything else you want your trainer to understand about you, your goals, or your circumstances?"/></Field>
        <label className="paid-intake-safety"><input type="checkbox" checked={form.safety_review_acknowledged} onChange={e=>set("safety_review_acknowledged",e.target.checked)}/><span><strong>Safety acknowledgement *</strong><br/>I have provided accurate information to the best of my knowledge. I understand I should consult an appropriate healthcare professional about medical concerns or exercise restrictions, and I will tell my trainer if my health or limitations change.</span></label>
      </section>
      {error&&<p className="form-error">{error}</p>}{notice&&<p className="form-success">{notice}</p>}{uploadNotice&&<p className="form-success">{uploadNotice}</p>}
      <div className="paid-intake-actions">{onCancel&&<button type="button" className="button-outline" onClick={onCancel} disabled={saving||uploading}>Back to membership</button>}<button type="button" className="button-outline" onClick={()=>save(null,false)} disabled={saving||uploading}>{saving||uploading?<LoaderCircle className="spin" size={16}/>:<Save size={16}/>} Save draft</button><button type="submit" className="button-primary" disabled={saving}>{saving?<LoaderCircle className="spin" size={16}/>:<CheckCircle2 size={16}/>} {onCheckout?"Save intake & continue to payment":submitted?"Update & resubmit intake":"Submit coaching intake"} <ArrowUpRight size={16}/></button></div>
      <section className="paid-intake-section"><p className="eyebrow">YOUR PRIVACY</p><h3>YOUR INFORMATION STAYS WITH YOUR COACHING TEAM.</h3><p className="paid-intake-hint">Information submitted through Unbound Athletics is used to provide and manage your membership and coaching services. Your information is not sold or shared with unrelated third parties for their marketing purposes. Access is limited to authorized personnel and trainers who need it to provide your services. Trusted service providers may securely process information on our behalf to operate the app. Information may also be disclosed when required by law or when reasonably necessary to protect safety, rights, or security. Please do not submit information you do not want included in your coaching record.</p></section>    </form>    }
  </section>;
}
