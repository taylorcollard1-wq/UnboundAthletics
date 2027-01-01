import React from "react";

export default function HeightPicker({ value, onChange, required = false }) {
  const total = value === "" || value == null ? null : Number(value);
  const feet = total == null || !Number.isFinite(total) ? "" : String(Math.floor(total / 12));
  const inches = total == null || !Number.isFinite(total) ? "" : String(Math.round(total % 12));
  function update(nextFeet, nextInches) {
    if (nextFeet === "" || nextInches === "") {
      onChange("");
      return;
    }
    onChange(String(Number(nextFeet) * 12 + Number(nextInches)));
  }
  return <div className="height-entry-group">
    <span className="height-entry-label">Height</span>
    <div className="height-picker-fields">
      <label>Feet
        <select required={required} value={feet} onChange={event => update(event.target.value, inches === "" ? "0" : inches)} aria-label="Height in feet">
          <option value="">Feet</option>
          {Array.from({length: 5}, (_, index) => index + 3).map(option => <option key={option} value={option}>{option} ft</option>)}
        </select>
      </label>
      <label>Inches
        <select required={required} value={inches} onChange={event => update(feet === "" ? "5" : feet, event.target.value)} aria-label="Additional inches">
          <option value="">Inches</option>
          {Array.from({length: 12}, (_, index) => index).map(option => <option key={option} value={option}>{option} in</option>)}
        </select>
      </label>
    </div>
    <small className="height-picker-help">Scroll the lists to select your height.</small>
  </div>;
}
