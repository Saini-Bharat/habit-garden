"use client";

import { useState, useTransition } from "react";

export function QuantityStepper({
  value,
  goal,
  unit,
  onChange,
}: {
  value: number;
  goal?: number;
  unit?: string;
  onChange: (next: number) => Promise<void>;
}) {
  const [amount, setAmount] = useState(value);
  const [pending, startTransition] = useTransition();

  function commit(next: number) {
    const clamped = Math.max(0, next);
    setAmount(clamped);
    startTransition(() => {
      void onChange(clamped);
    });
  }

  const hit = goal ? amount >= goal : amount > 0;
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="decrease" className="hg-btn h-8 w-8 text-lg leading-none" onClick={() => commit(amount - 1)}>-</button>
      <span className={`min-w-16 text-center ${hit ? "font-bold" : ""}`} style={hit ? { color: "var(--green)" } : undefined}>
        {amount}{goal ? ` / ${goal}` : ""} {unit}
      </span>
      <button type="button" aria-label="increase" className="hg-btn h-8 w-8 text-lg leading-none" onClick={() => commit(amount + 1)}>+</button>
      {pending && <span className="hg-muted text-xs italic">saving</span>}
    </div>
  );
}
