import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.TEST_SUPABASE_URL;
const anonKey = process.env.TEST_SUPABASE_ANON_KEY;
const memberEmail = process.env.TEST_MEMBER_EMAIL;
const memberPassword = process.env.TEST_MEMBER_PASSWORD;
const trainerEmail = process.env.TEST_TRAINER_EMAIL;
const trainerPassword = process.env.TEST_TRAINER_PASSWORD;
const clientId = process.env.TEST_MEMBER_ID;
const otherMemberId = process.env.TEST_OTHER_MEMBER_ID;
const unassignedTrainerEmail = process.env.TEST_UNASSIGNED_TRAINER_EMAIL;
const unassignedTrainerPassword = process.env.TEST_UNASSIGNED_TRAINER_PASSWORD;
const masterTrainerEmail = process.env.TEST_MASTER_TRAINER_EMAIL;
const masterTrainerPassword = process.env.TEST_MASTER_TRAINER_PASSWORD;

const configured = Boolean(url && anonKey);
const roleAccountsConfigured = Boolean(
  configured && memberEmail && memberPassword && trainerEmail &&
  trainerPassword && clientId && otherMemberId
);

function client() {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

test("anonymous caller cannot read workout history", { skip: !configured }, async () => {
  const supabase = client();
  const { data, error } = await supabase.rpc("get_workout_history_v1", {
    p_client_id: null
  });
  assert.ok(error, "anonymous workout-history request should be rejected");
  assert.equal(data, null);
});

test("member can read their own workout history", { skip: !roleAccountsConfigured }, async () => {
  const supabase = client();
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: memberEmail,
    password: memberPassword
  });
  assert.ifError(authError);

  const { data, error } = await supabase.rpc("get_workout_history_v1", {
    p_client_id: null
  });
  assert.ifError(error);
  assert.ok(Array.isArray(data), "history response should be an array");
});

test("member cannot request another member's workout history", { skip: !roleAccountsConfigured }, async () => {
  const supabase = client();
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: memberEmail,
    password: memberPassword
  });
  assert.ifError(authError);

  const { data, error } = await supabase.rpc("get_workout_history_v1", {
    p_client_id: otherMemberId
  });
  assert.ok(error || data?.length === 0,
    "member must not receive another member's workout history");
});

test("assigned trainer can read their assigned member history", { skip: !roleAccountsConfigured }, async () => {
  const supabase = client();
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: trainerEmail,
    password: trainerPassword
  });
  assert.ifError(authError);

  const { data, error } = await supabase.rpc("get_workout_history_v1", {
    p_client_id: clientId
  });
  assert.ifError(error);
  assert.ok(Array.isArray(data), "trainer history response should be an array");
});

test("unassigned trainer access is denied", {
  skip: !(configured && unassignedTrainerEmail && unassignedTrainerPassword && clientId)
}, async () => {
  const supabase = client();
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: unassignedTrainerEmail,
    password: unassignedTrainerPassword
  });
  assert.ifError(authError);
  const { data, error } = await supabase.rpc("get_workout_history_v1", {
    p_client_id: clientId
  });
  assert.ok(error || (Array.isArray(data) && data.length === 0));
});

test("master trainer can read member history", {
  skip: !(configured && masterTrainerEmail && masterTrainerPassword && clientId)
}, async () => {
  const supabase = client();
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: masterTrainerEmail,
    password: masterTrainerPassword
  });
  assert.ifError(authError);
  const { data, error } = await supabase.rpc("get_workout_history_v1", {
    p_client_id: clientId
  });
  assert.ifError(error);
  assert.ok(Array.isArray(data));
});

test("regular trainer cannot approve or edit a trainer handoff", {
  skip: !(configured && trainerEmail && trainerPassword)
}, async () => {
  const supabase = client();
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: trainerEmail,
    password: trainerPassword
  });
  assert.ifError(authError);

  // A fixed, non-existent UUID keeps this negative permission test non-mutating:
  // the RPC must reject the trainer role before looking up or changing a handoff.
  const { error } = await supabase.rpc("review_trainer_handoff", {
    p_handoff_id: "00000000-0000-4000-8000-000000000000",
    p_approve: false,
    p_master_notes: "unauthorized test attempt"
  });
  assert.ok(error, "regular trainer must not review or change handoff records");
  assert.match(error.message, /Master Trainer access required/i);
});
