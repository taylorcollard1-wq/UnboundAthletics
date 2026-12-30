import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";

const blankSet = (number, unit = "lb") => ({
  set_number: number,
  reps_completed: "",
  actual_weight: "",
  weight_unit: unit,
  notes: ""
});

function formatDate(value) {
  if (!value) return "Date not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date not recorded"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function ExerciseCard({ exercise, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [sets, setSets] = useState([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function startLogging() {
    const count = Math.max(1, Math.min(10, Number(exercise.sets_prescribed) || 3));
    setSets(Array.from({ length: count }, (_, index) => blankSet(index + 1, exercise.weight_unit || "lb")));
    setNotes("");
    setError("");
    setMessage("");
    setEditing(true);
  }

  function updateSet(index, field, value) {
    setSets(current => current.map((row, i) => i === index ? { ...row, [field]: value } : row));
  }

  function addSet() {
    if (sets.length >= 50) return;
    setSets(current => [...current, blankSet(current.length + 1)]);
  }

  function removeSet(index) {
    setSets(current => current.filter((_, i) => i !== index).map((row, i) => ({ ...row, set_number: i + 1 })));
  }

  async function saveSession(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = sets.map(row => ({
        set_number: row.set_number,
        reps_completed: Number(row.reps_completed),
        actual_weight: Number(row.actual_weight),
        weight_unit: row.weight_unit,
        notes: row.notes.trim() || null
      }));
      if (payload.some(row => !Number.isInteger(row.reps_completed) || row.reps_completed < 0 ||
          !Number.isFinite(row.actual_weight) || row.actual_weight < 0)) {
        throw new Error("Enter valid completed reps and a nonnegative weight for every set.");
      }
      const { error: saveError } = await supabase.rpc("save_workout_session_v1", {
        p_exercise_id: exercise.exercise_id,
        p_completed: true,
        p_notes: notes.trim() || null,
        p_sets: payload,
        p_performed_at: new Date().toISOString()
      });
      if (saveError) throw saveError;
      setMessage("Session saved to your history.");
      setEditing(false);
      await onSaved();
    } catch (e) {
      setError(e.message || "We could not save this workout. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="member-exercise">
      <div className="member-exercise-head">
        <div>
          <h4>{exercise.exercise_name || "Exercise"}</h4>
          <p className="member-prescription">
            {exercise.sets_prescribed ?? "—"} sets · {exercise.reps_prescribed ?? "Reps not set"}
            {exercise.prescribed_weight != null ? ` · ${exercise.prescribed_weight} ${exercise.weight_unit || "lb"} prescribed` : ""}
            {exercise.rest_seconds ? ` · ${exercise.rest_seconds}s rest` : ""}
          </p>
        </div>
        <button className="member-record-button" onClick={startLogging}>Record session +</button>
      </div>
      {exercise.coach_notes && <p className="member-coach-note">{exercise.coach_notes}</p>}
      {message && <p className="form-success">{message}</p>}
      {exercise.history?.length > 0 && (
        <div className="member-history">
          <p className="member-mini-label">YOUR HISTORY</p>
          {exercise.history.map((entry, index) => (
            <div className="member-history-event" key={entry.workout_log_id || index}>
              <div className="member-history-meta">
                <strong>{formatDate(entry.performed_at)}</strong>
                <span>{entry.completed ? "Completed" : "Logged"}</span>
              </div>
              {entry.notes && <p>{entry.notes}</p>}
              <div className="member-set-history">
                {(entry.sets || []).map(set => (
                  <span key={set.set_number}>Set {set.set_number}: {set.reps_completed} reps × {set.actual_weight} {set.weight_unit}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <form className="member-log-form" onSubmit={saveSession}>
          <p className="member-mini-label">LOG THIS SESSION</p>
          {sets.map((row, index) => (
            <div className="member-set-row" key={row.set_number}>
              <strong>Set {row.set_number}</strong>
              <label>Reps<input required type="number" min="0" max="1000" step="1" value={row.reps_completed} onChange={e => updateSet(index, "reps_completed", e.target.value)}/></label>
              <label>Weight<input required type="number" min="0" step="0.1" value={row.actual_weight} onChange={e => updateSet(index, "actual_weight", e.target.value)}/></label>
              <label>Unit<select value={row.weight_unit} onChange={e => updateSet(index, "weight_unit", e.target.value)}><option value="lb">lb</option><option value="kg">kg</option></select></label>
              {sets.length > 1 && <button type="button" className="member-remove-set" onClick={() => removeSet(index)} aria-label={`Remove set ${row.set_number}`}>×</button>}
              <label className="member-set-note">Set note<input value={row.notes} onChange={e => updateSet(index, "notes", e.target.value)} placeholder="Optional"/></label>
            </div>
          ))}
          <button type="button" className="member-add-set" onClick={addSet} disabled={sets.length >= 50}>+ Add set</button>
          <label className="member-session-note">Session notes<textarea rows="2" value={notes} onChange={e => setNotes(e.target.value)} placeholder="How did this exercise feel?"/></label>
          {error && <p className="form-error">{error}</p>}
          <div className="member-log-actions">
            <button type="button" className="member-cancel" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
            <button className="button-primary" type="submit" disabled={busy}>{busy ? "Saving..." : "Save workout"}</button>
          </div>
        </form>
      )}
    </article>
  );
}

function localDay(date) {
  const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");
  return y+"-"+m+"-"+d;
}
function shiftDay(value,amount){const date=new Date(value+"T12:00:00");date.setDate(date.getDate()+amount);return localDay(date);}
function SelfWorkoutLogger({ history, onSaved }) {
  const today=localDay(new Date());
  const [selectedDay,setSelectedDay]=useState(today);
  const [title,setTitle]=useState("");
  const [notes,setNotes]=useState("");
  const [exercises,setExercises]=useState([{exercise_name:"",sets:[blankSet(1),blankSet(2),blankSet(3)]}]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const dayPages=Array.from({length:29},(_,i)=>shiftDay(today,i-14));
  const dayHistory=history.filter(session=>localDay(new Date(session.performed_at))===selectedDay);
  const selectedDate=new Date(selectedDay+"T12:00:00");
  const dayLabel=selectedDate.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
  function updateExercise(index,field,value){setExercises(rows=>rows.map((row,i)=>i===index?{...row,[field]:value}:row));}
  function updateSet(exIndex,setIndex,field,value){setExercises(rows=>rows.map((row,i)=>i===exIndex?{...row,sets:row.sets.map((s,j)=>j===setIndex?{...s,[field]:value}:s)}:row));}
  function addExercise(){if(exercises.length<40)setExercises(rows=>[...rows,{exercise_name:"",sets:[blankSet(1),blankSet(2),blankSet(3)]}]);}
  function addSet(exIndex){setExercises(rows=>rows.map((row,i)=>i===exIndex&&row.sets.length<50?{...row,sets:[...row.sets,blankSet(row.sets.length+1)]}:row));}
  async function save(event){
    event.preventDefault();setBusy(true);setError("");
    try{
      const payload=exercises.map(ex=>({exercise_name:ex.exercise_name.trim(),sets:ex.sets.map(s=>({reps_completed:Number(s.reps_completed),actual_weight:Number(s.actual_weight),weight_unit:s.weight_unit,notes:s.notes.trim()||null}))}));
      if(!title.trim()||payload.some(ex=>!ex.exercise_name||!ex.sets.length||ex.sets.some(s=>!Number.isInteger(s.reps_completed)||s.reps_completed<0||!Number.isFinite(s.actual_weight)||s.actual_weight<0)))throw new Error("Add a workout name, exercise names, and valid reps and weights for each set.");
      const performedAt=new Date(selectedDay+"T12:00:00").toISOString();
      const {error:saveError}=await supabase.rpc("save_self_workout_session_v1",{p_title:title.trim(),p_notes:notes.trim()||null,p_performed_at:performedAt,p_exercises:payload});
      if(saveError)throw saveError;
      setTitle("");setNotes("");setExercises([{exercise_name:"",sets:[blankSet(1),blankSet(2),blankSet(3)]}]);
      await onSaved();
    }catch(e){setError(e.message||"Workout could not be saved.");}finally{setBusy(false);}
  }
  return <section className="self-workout-log">
    <div className="member-workouts-heading"><div><p className="eyebrow">YOUR OWN TRAINING / OPEN TO EVERY MEMBER</p><h3>YOUR TRAINING <em>NOTEBOOK.</em></h3><p>A page for every day. Swipe or scroll sideways to turn back through your training or ahead to plan what's next.</p></div></div>
    <section className="workout-notebook" aria-label="Daily workout notebook">
      <div className="workout-notebook-binding"><span/><span/><span/><span/><span/><span/></div>
      <div className="workout-notebook-paper">
        <div className="workout-notebook-top"><span>UNBOUND ATHLETICS / TRAINING JOURNAL</span><span>FIELD NOTES · 01</span></div>
        <div className="workout-day-rail" aria-label="Choose a day">{dayPages.map(day=>{const date=new Date(day+"T12:00:00");const active=day===selectedDay;return <button type="button" key={day} className={active?"active":""} aria-current={active?"date":undefined} onClick={()=>setSelectedDay(day)}><small>{date.toLocaleDateString(undefined,{weekday:"short"})}</small><b>{date.getDate()}</b><i>{history.some(item=>localDay(new Date(item.performed_at))===day)?"●":" "}</i></button>})}</div>
        <div className="workout-notebook-date"><button type="button" onClick={()=>setSelectedDay(shiftDay(selectedDay,-1))} aria-label="Previous day">←</button><div><span>{selectedDay===today?"CURRENT DAY":selectedDay<today?"LOOKING BACK":"UP NEXT"}</span><h4>{dayLabel}</h4></div><button type="button" onClick={()=>setSelectedDay(shiftDay(selectedDay,1))} aria-label="Next day">→</button></div>
        {dayHistory.length>0&&<div className="workout-day-entries"><p className="eyebrow">ON THIS PAGE</p>{dayHistory.map(session=><article className="self-history-card" key={session.session_id}><div className="member-history-meta"><strong>{session.title}</strong><span>{formatDate(session.performed_at)}</span></div>{session.notes&&<p>{session.notes}</p>}{(session.exercises||[]).map((ex,i)=><div className="self-history-exercise" key={i}><b>{ex.exercise_name}</b><div className="member-set-history">{(ex.sets||[]).map(set=><span key={set.set_number}>Set {set.set_number}: {set.reps_completed} reps × {set.actual_weight} {set.weight_unit}</span>)}</div></div>)}</article>)}</div>}
        <form className="member-log-form self-log-form" onSubmit={save}>
          <div className="workout-notebook-section-title"><span>DAILY ENTRY</span><span>{selectedDay>today?"PLAN AHEAD":selectedDay<today?"PAST SESSION":"TODAY'S WORK"}</span></div>
          <label>Workout name<input required maxLength="160" value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Lower body / home workout"/></label>
          {exercises.map((ex,i)=><section className="self-log-exercise" key={i}>
            <div className="self-log-exercise-head"><b>EXERCISE {String(i+1).padStart(2,"0")}</b>{exercises.length>1&&<button type="button" className="member-remove-set" onClick={()=>setExercises(rows=>rows.filter((_,j)=>j!==i))}>Remove</button>}</div>
            <label>Exercise<input required value={ex.exercise_name} onChange={e=>updateExercise(i,"exercise_name",e.target.value)} placeholder="Exercise name"/></label>
            {ex.sets.map((set,j)=><div className="member-set-row" key={j}><strong>Set {j+1}</strong><label>Reps<input required type="number" min="0" max="1000" value={set.reps_completed} onChange={e=>updateSet(i,j,"reps_completed",e.target.value)}/></label><label>Weight<input required type="number" min="0" step="0.1" value={set.actual_weight} onChange={e=>updateSet(i,j,"actual_weight",e.target.value)}/></label><label>Unit<select value={set.weight_unit} onChange={e=>updateSet(i,j,"weight_unit",e.target.value)}><option value="lb">lb</option><option value="kg">kg</option></select></label><label className="member-set-note">Set note<input value={set.notes} onChange={e=>updateSet(i,j,"notes",e.target.value)} placeholder="Optional"/></label></div>)}
            <button type="button" className="member-add-set" onClick={()=>addSet(i)} disabled={ex.sets.length>=50}>+ Add set</button>
          </section>)}
          <button type="button" className="member-add-set" onClick={addExercise} disabled={exercises.length>=40}>+ Add another exercise</button>
          <label className="member-session-note">Workout notes<textarea rows="2" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="How did the workout feel?"/></label>
          {error&&<p className="form-error">{error}</p>}
          <button className="button-primary" type="submit" disabled={busy}>{busy?"Saving…":selectedDay>today?"Save planned workout": "Save to this day's page"}</button>
        </form>
        <div className="workout-notebook-footer"><span>UNBOUND / KEEP SHOWING UP</span><span>PAGE {dayPages.indexOf(selectedDay)+1}</span></div>
      </div>
    </section>
  </section>;
}
export default function MemberWorkoutPanel({ isPaid = false, onUpgrade = () => {} }) {
  const [plans, setPlans] = useState([]);
  const [selfHistory,setSelfHistory]=useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [selfResult,planResult]=await Promise.all([
        supabase.rpc("get_my_self_workout_history_v1"),
        isPaid ? supabase.rpc("get_workout_history_v1",{p_client_id:null}) : Promise.resolve({data:[],error:null})
      ]);
      if(selfResult.error)throw selfResult.error;
      if(planResult.error)throw planResult.error;
      setSelfHistory(Array.isArray(selfResult.data)?selfResult.data:[]);
      setPlans(Array.isArray(planResult.data)?planResult.data:[]);
    } catch(e) {
      setError(e?.message||"Your workout history could not be loaded. Please try again.");
      setSelfHistory([]);setPlans([]);
    } finally { setLoading(false); }
  }, [isPaid]);

  useEffect(() => { load(); }, [load]);

  return (
    <section className="member-workouts">
      <div className="member-workouts-heading">
        <div>
          <p className="eyebrow">YOUR TRAINING</p>
          <h3>THE WORK, <em>YOUR WAY.</em></h3>
          <p>Your published sessions and the history you build as you go.</p>
        </div>
        <button className="member-refresh" onClick={load} disabled={loading}>Refresh</button>
      </div>
      {loading && <p className="member-workout-state">Loading your workouts...</p>}\n      {!loading&&<SelfWorkoutLogger history={selfHistory} onSaved={load}/>} 
      {error && <p className="form-error">{error}</p>}
      {!loading && !error && plans.length === 0 && isPaid && (
        <div className="member-workout-empty">
          <span>01 / YOUR NEXT STEP</span>
          <h4>Nothing assigned yet.</h4>
          <p>When your trainer publishes a workout, it will show up here. Your training should be built around you, not a generic template.</p>
        </div>
      )}
      {!loading && !error && plans.map((plan, index) => (
        <section className="member-plan" key={plan.plan_id || index}>
          <div className="member-plan-heading">
            <div>
              <span className="member-mini-label">{formatDate(plan.week_start)} · DAY {plan.day_of_week ?? "—"}</span>
              <h4>{plan.session_label || plan.title || "Training session"}</h4>
            </div>
            <span className="member-published">PUBLISHED</span>
          </div>
          {(plan.exercises || []).map((exercise, exerciseIndex) => (
            <ExerciseCard key={exercise.exercise_id || exerciseIndex} exercise={exercise} onSaved={load}/>
          ))}
        </section>
      ))}
      {!loading && !error && !isPaid && <section className="member-locked-feature member-training-lock"><div className="member-locked-preview"><span className="member-lock-mark">🔒</span><p className="eyebrow">TRAINER PROGRAM / LOCKED</p><h3>UNLOCK YOUR POTENTIAL.</h3><p>Personalized programming built around your goals, your abilities, and your progress.</p><div className="member-program-mock"><span>WEEKLY TRAINING / PREVIEW</span><b>01 / STRENGTH + CONTROL</b><i/><i/><i/><small>PERSONALIZED PLAN · COACH NOTES</small></div></div><div className="member-locked-copy"><span>COACHING ACCESS</span><h4>Unlock your potential.</h4><p>Individualized workout plans, professional exercise guidance, and trainer feedback become available with a coaching membership.</p><button className="button-primary" onClick={onUpgrade}>View membership options</button></div></section>}
    </section>
  );
}
