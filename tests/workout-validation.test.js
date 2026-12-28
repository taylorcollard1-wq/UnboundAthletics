import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidWorkoutWeekday,
  validateWorkoutSetRows
} from "../src/lib/workout-validation.js";

test("weekday validation accepts Monday through Sunday", () => {
  for (let day = 1; day <= 7; day += 1) {
    assert.equal(isValidWorkoutWeekday(day), true);
  }
});

test("weekday validation rejects values outside 1 through 7", () => {
  for (const day of [0, 8, -1, 1.5, "1", null]) {
    assert.equal(isValidWorkoutWeekday(day), false);
  }
});

test("set validation accepts lb and kg rows", () => {
  assert.equal(validateWorkoutSetRows([
    { set_number: 1, reps_completed: 10, actual_weight: 35, weight_unit: "lb", notes: null },
    { set_number: 2, reps_completed: 8, actual_weight: 16, weight_unit: "kg", notes: "Hard set" }
  ]), null);
});

test("set validation accepts an empty history event", () => {
  assert.equal(validateWorkoutSetRows([]), null);
});

test("set validation rejects non-arrays and more than 50 rows", () => {
  assert.match(validateWorkoutSetRows(null), /array/);
  assert.match(validateWorkoutSetRows(Array.from({ length: 51 }, (_, i) => ({
    set_number: i + 1, reps_completed: 1, actual_weight: 1, weight_unit: "lb"
  }))), /50 sets/);
});

test("set validation rejects duplicate and out-of-range set numbers", () => {
  const row = { reps_completed: 8, actual_weight: 20, weight_unit: "lb" };
  assert.match(validateWorkoutSetRows([{ ...row, set_number: 1 }, { ...row, set_number: 1 }]), /unique/);
  assert.match(validateWorkoutSetRows([{ ...row, set_number: 51 }]), /1 to 50/);
});

test("set validation rejects invalid reps, weights, and units", () => {
  assert.match(validateWorkoutSetRows([
    { set_number: 1, reps_completed: 1001, actual_weight: 10, weight_unit: "lb" }
  ]), /reps/);
  assert.match(validateWorkoutSetRows([
    { set_number: 1, reps_completed: 8, actual_weight: -1, weight_unit: "lb" }
  ]), /weight/);
  assert.match(validateWorkoutSetRows([
    { set_number: 1, reps_completed: 8, actual_weight: 10, weight_unit: "lbs" }
  ]), /lb or kg/);
});

test("set validation rejects malformed rows and non-text notes", () => {
  assert.match(validateWorkoutSetRows([null]), /object/);
  assert.match(validateWorkoutSetRows([
    { set_number: 1, reps_completed: 8, actual_weight: 10, weight_unit: "lb", notes: 42 }
  ]), /notes/);
});
