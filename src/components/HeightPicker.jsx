import React, { useEffect, useRef } from "react";

const ITEM_HEIGHT = 44;
const FEET = [3, 4, 5, 6, 7];
const INCHES = Array.from({ length: 12 }, (_, index) => index);

function Wheel({ label, values, selected, suffix, onSelect }) {
  const wheelRef = useRef(null);
  const settleRef = useRef(null);

  useEffect(() => {
    const index = values.indexOf(selected);
    if (index >= 0 && wheelRef.current) {
      wheelRef.current.scrollTo({ top: index * ITEM_HEIGHT, behavior: "auto" });
    }
  }, [selected, values]);

  useEffect(() => () => clearTimeout(settleRef.current), []);

  function handleScroll() {
    clearTimeout(settleRef.current);
    settleRef.current = setTimeout(() => {
      const element = wheelRef.current;
      if (!element) return;
      const index = Math.max(0, Math.min(values.length - 1, Math.round(element.scrollTop / ITEM_HEIGHT)));
      onSelect(values[index]);
      element.scrollTo({ top: index * ITEM_HEIGHT, behavior: "smooth" });
    }, 100);
  }

  return <div className="height-wheel-column">
    <span className="height-wheel-label">{label}</span>
    <div className="height-wheel-shell">
      <div className="height-wheel-highlight" aria-hidden="true" />
      <div
        ref={wheelRef}
        className="height-wheel"
        role="listbox"
        aria-label={label}
        aria-activedescendant={`height-${label}-${selected}`}
        tabIndex={0}
        onScroll={handleScroll}
        onKeyDown={event => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          const index = values.indexOf(selected);
          const next = Math.max(0, Math.min(values.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
          onSelect(values[next]);
        }}
      >
        <div className="height-wheel-spacer" />
        {values.map(value => <button
          type="button"
          role="option"
          aria-selected={value === selected}
          id={`height-${label}-${value}`}
          className={`height-wheel-option ${value === selected ? "selected" : ""}`}
          key={value}
          onClick={() => {
            onSelect(value);
            wheelRef.current?.scrollTo({ top: values.indexOf(value) * ITEM_HEIGHT, behavior: "smooth" });
          }}
        >{value} <span>{suffix}</span></button>)}
        <div className="height-wheel-spacer" />
      </div>
    </div>
  </div>;
}

export default function HeightPicker({ value, onChange, required = false }) {
  const total = value === "" || value == null ? null : Number(value);
  const feet = total == null || !Number.isFinite(total) ? 5 : Math.max(3, Math.min(7, Math.floor(total / 12)));
  const inches = total == null || !Number.isFinite(total) ? 6 : Math.max(0, Math.min(11, Math.round(total % 12)));
  function update(nextFeet, nextInches) {
    onChange(String(nextFeet * 12 + nextInches));
  }
  return <div className="height-entry-group">
    <span className="height-entry-label">Height{required ? " *" : ""}</span>
    <div className="height-wheel-picker">
      <Wheel label="Feet" values={FEET} selected={feet} suffix="ft" onSelect={next => update(next, inches)} />
      <Wheel label="Inches" values={INCHES} selected={inches} suffix="in" onSelect={next => update(feet, next)} />
    </div>
    <small className="height-picker-help">Swipe or scroll each wheel. Your selected height is highlighted in the center.</small>
  </div>;
}
