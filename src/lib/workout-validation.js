const VALID_WEIGHT_UNITS = new Set(["lb", "kg"]);

export function isValidWorkoutWeekday(value) {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

/**
 * Returns a human-readable validation error, or null when the payload is valid.
 * This is client-side input validation only; Supabase RPCs and RLS remain authoritative.
 */
export function validateWorkoutSetRows(rows) {
  if (!Array.isArray(rows)) return "Sets must be an array.";
  if (rows.length > 50) return "A workout event can contain at most 50 sets.";

  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      return `Set ${index + 1} must be an object.`;
    }
    if (!Number.isInteger(row.set_number) || row.set_number < 1 || row.set_number > 50) {
      return `Set ${index + 1} must have a set number from 1 to 50.`;
    }
    if (seen.has(row.set_number)) return "Set numbers must be unique.";
    seen.add(row.set_number);

    if (!Number.isInteger(row.reps_completed) ||
        row.reps_completed < 0 || row.reps_completed > 1000) {
      return `Set ${index + 1} must have completed reps from 0 to 1000.`;
    }
    if (typeof row.actual_weight !== "number" ||
        !Number.isFinite(row.actual_weight) || row.actual_weight < 0) {
      return `Set ${index + 1} must have a nonnegative numeric weight.`;
    }
    if (!VALID_WEIGHT_UNITS.has(row.weight_unit)) {
      return `Set ${index + 1} must use lb or kg.`;
    }
    if (row.notes != null && typeof row.notes !== "string") {
      return `Set ${index + 1} notes must be text or null.`;
    }
  }
  return null;
}
