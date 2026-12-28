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

const configured = Boolean(url && anonKey);
const roleAccountsConfigured = Boolean(
  configured && memberEmail && memberPassword && trainerEmail &&
  trainerPassword && clientId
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

  const otherMemberId = process.env.TEST_OTHER_MEMBER_ID;
  if (!otherMemberId) {
    return assert.fail("Set TEST_OTHER_MEMBER_ID to a separate test member UUID");
  }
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
