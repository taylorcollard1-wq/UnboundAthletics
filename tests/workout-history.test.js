import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.TEST_SUPABASE_URL;
const anonKey = process.env.TEST_SUPABASE_ANON_KEY;
const email = process.env.TEST_MEMBER_EMAIL;
const password = process.env.TEST_MEMBER_PASSWORD;
const publishedExerciseId = process.env.TEST_PUBLISHED_EXERCISE_ID;
const draftExerciseId = process.env.TEST_DRAFT_EXERCISE_ID;
const configured = Boolean(url && anonKey && email && password);

function client() {
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function signIn(supabase) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  assert.ifError(error);
}

function collectLogs(value, output = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectLogs(item, output);
  } else if (value && typeof value === "object") {
    if (typeof value.workout_log_id === "string") output.push(value);
    for (const child of Object.values(value)) collectLogs(child, output);
  }
  return output;
}

test("repeated saves create separate workout history events with set data", {
  skip: !(configured && publishedExerciseId)
}, async () => {
  const supabase = client();
  await signIn(supabase);
  const firstSets = [{ set_number: 1, reps_completed: 10, actual_weight: 30, weight_unit: "lb", notes: "First session" }];
  const secondSets = [{ set_number: 1, reps_completed: 8, actual_weight: 35, weight_unit: "lb", notes: "Second session" }];
  const first = await supabase.rpc("save_workout_session_v1", {
    p_exercise_id: publishedExerciseId, p_completed: true, p_notes: "First test event", p_sets: firstSets
  });
  assert.ifError(first.error);
  const second = await supabase.rpc("save_workout_session_v1", {
    p_exercise_id: publishedExerciseId, p_completed: true, p_notes: "Second test event", p_sets: secondSets
  });
  assert.ifError(second.error);
  assert.ok(first.data && second.data && first.data !== second.data, "each save must return a distinct log UUID");

  const history = await supabase.rpc("get_workout_history_v1", { p_client_id: null });
  assert.ifError(history.error);
  const logs = collectLogs(history.data);
  const firstLog = logs.find(log => log.workout_log_id === first.data);
  const secondLog = logs.find(log => log.workout_log_id === second.data);
  assert.ok(firstLog, "first event must remain in history");
  assert.ok(secondLog, "second event must remain in history");
  assert.equal(firstLog.sets[0].reps_completed, 10);
  assert.equal(firstLog.sets[0].actual_weight, 30);
  assert.equal(secondLog.sets[0].reps_completed, 8);
  assert.equal(secondLog.sets[0].actual_weight, 35);
});

test("member cannot save performance against an unpublished exercise", {
  skip: !(configured && draftExerciseId)
}, async () => {
  const supabase = client();
  await signIn(supabase);
  const result = await supabase.rpc("save_workout_session_v1", {
    p_exercise_id: draftExerciseId,
    p_completed: true,
    p_notes: "Must be rejected",
    p_sets: [{ set_number: 1, reps_completed: 5, actual_weight: 10, weight_unit: "lb", notes: null }]
  });
  assert.ok(result.error, "member write against a draft must be rejected");
});
