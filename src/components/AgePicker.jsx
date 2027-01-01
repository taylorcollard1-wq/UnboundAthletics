import React, { useEffect, useRef } from "react";

const ITEM_HEIGHT = 44;
const AGES = Array.from({ length: 137 }, (_, index) => index + 14);

export default function AgePicker({ value, onChange, required = false }) {
  const wheelRef = useRef(null);
  const settleRef = useRef(null);
  const age = value === "" || value == null ? 30 : Math.max(14, Math.min(150, Number(value)));

  useEffect(() => {
    if (wheelRef.current) wheelRef.current.scrollTo({ top: AGES.indexOf(age) * ITEM_HEIGHT, behavior: "auto" });
  }, [age]);

  useEffect(() => () => clearTimeout(settleRef.current), []);

  function select(next) {
    onChange(String(next));
    wheelRef.current?.scrollTo({ top: AGES.indexOf(next) * ITEM_HEIGHT, behavior: "smooth" });
  }

  function handleScroll() {
    clearTimeout(settleRef.current);
    settleRef.current = setTimeout(() => {
      const element = wheelRef.current;
      if (!element) return;
      const index = Math.max(0, Math.min(AGES.length - 1, Math.round(element.scrollTop / ITEM_HEIGHT)));
      select(AGES[index]);
    }, 100);
  }

  return <div className="height-entry-group age-entry-group">
    <span className="height-entry-label">Age{required ? " *" : ""}</span>
    <div className="height-wheel-picker age-wheel-picker">
      <div className="height-wheel-column">
        <span className="height-wheel-label">Years</span>
        <div className="height-wheel-shell">
          <div className="height-wheel-highlight" aria-hidden="true" />
          <div ref={wheelRef} className="height-wheel" role="listbox" aria-label="Age in years" tabIndex={0} onScroll={handleScroll}
            onKeyDown={event => {
              if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
              event.preventDefault();
              select(Math.max(14, Math.min(150, age + (event.key === "ArrowDown" ? 1 : -1))));
            }}>
            <div className="height-wheel-spacer" />
            {AGES.map(item => <button type="button" role="option" aria-selected={item === age} className={`height-wheel-option ${item === age ? "selected" : ""}`} key={item} onClick={() => select(item)}>{item} <span>yrs</span></button>)}
            <div className="height-wheel-spacer" />
          </div>
        </div>
      </div>
    </div>
    <small className="height-picker-help">Swipe or scroll to choose your age. Your selection is highlighted in the center.</small>
  </div>;
}
