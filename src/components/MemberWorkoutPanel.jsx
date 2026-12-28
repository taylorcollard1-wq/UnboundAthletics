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

export default function MemberWorkoutPanel({ isPaid = false }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!isPaid) { setPlans([]); setError(""); setLoading(false); return; }
    setLoading(true);
    setError("");
    const { data, error: loadError } = await supabase.rpc("get_workout_history_v1", { p_client_id: null });
    if (loadError) {
      setError(loadError.message || "Your workouts could not be loaded.");
      setPlans([]);
    } else {
      setPlans(Array.isArray(data) ? data : []);
    }
    setLoading(false);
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
      {loading && <p className="member-workout-state">Loading your workouts...</p>}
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
      {!loading && !error && !isPaid && <section className="member-locked-feature member-training-lock"><div className="member-locked-preview"><span className="member-lock-mark">🔒</span><p className="eyebrow">TRAINER PROGRAM / LOCKED</p><h3>UNLOCK YOUR POTENTIAL.</h3><p>Personalized programming built around your goals, your abilities, and your progress.</p><div className="member-program-mock"><span>WEEKLY TRAINING / PREVIEW</span><b>01 / STRENGTH + CONTROL</b><i/><i/><i/><small>PERSONALIZED PLAN · COACH NOTES</small></div></div><div className="member-locked-copy"><span>COACHING ACCESS</span><h4>Unlock your potential.</h4><p>Individualized workout plans, professional exercise guidance, and trainer feedback become available with a coaching membership.</p></div></section>}
    </section>
  );
}
