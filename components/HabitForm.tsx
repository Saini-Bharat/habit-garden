"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function HabitForm({
  action,
  initial,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  initial?: Partial<Habit>;
  submitLabel: string;
}) {
  const [type, setType] = useState(initial?.type ?? "checkbox");
  const [schedule, setSchedule] = useState<number[]>(initial?.schedule ?? [0, 1, 2, 3, 4, 5, 6]);
  const [targetType, setTargetType] = useState<"schedule" | "weekly">(initial?.targetType ?? "schedule");

  function toggleDay(day: number) {
    setSchedule((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input name="emoji" aria-label="emoji" defaultValue={initial?.emoji ?? ""} placeholder="emoji" className="hg-field w-16 px-2 py-2 text-center" />
      <input name="name" aria-label="Habit name" defaultValue={initial?.name ?? ""} placeholder="Habit name" required className="hg-field min-w-48 flex-1 px-3 py-2" />
      <select name="type" value={type} onChange={(e) => setType(e.target.value as Habit["type"])} className="hg-field px-3 py-2">
        <option value="checkbox">Checkbox</option>
        <option value="quantity">Quantity</option>
      </select>
      {type === "quantity" && (
        <>
          <input name="unit" aria-label="unit" defaultValue={initial?.unit ?? ""} placeholder="unit (min, reps)" className="hg-field w-32 px-3 py-2" />
          <input name="goal" type="number" min={0} aria-label="daily goal" defaultValue={initial?.goal ?? ""} placeholder="daily goal" className="hg-field w-28 px-3 py-2" />
        </>
      )}
      <input name="color" type="color" defaultValue={initial?.color ?? "#7c9c6a"} aria-label="habit color" className="hg-swatch h-10 w-12" />

      <div className="flex flex-col gap-1" role="group" aria-label="Target type">
        <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Target</span>
        <div className="flex gap-3 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="targetType"
              value="schedule"
              checked={targetType === "schedule"}
              onChange={() => setTargetType("schedule")}
            />
            Specific days
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="targetType"
              value="weekly"
              checked={targetType === "weekly"}
              onChange={() => setTargetType("weekly")}
            />
            Times per week
          </label>
        </div>
      </div>

      {targetType === "schedule" ? (
        <div className="flex flex-col gap-1" role="group" aria-label="Due days">
          <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Due days</span>
          <div className="flex gap-1">
            {WEEKDAY_LETTERS.map((letter, day) => {
              const checked = schedule.includes(day);
              return (
                <label
                  key={day}
                  title={WEEKDAY_NAMES[day]}
                  className="hg-day flex h-9 w-9 cursor-pointer items-center justify-center text-xs select-none"
                  style={{
                    background: checked ? "var(--green)" : "transparent",
                    color: checked ? "var(--check-mark)" : "var(--ink)",
                  }}
                >
                  <input
                    type="checkbox"
                    name="schedule"
                    value={day}
                    checked={checked}
                    onChange={() => toggleDay(day)}
                    aria-label={WEEKDAY_NAMES[day]}
                    className="sr-only"
                  />
                  {letter}
                </label>
              );
            })}
          </div>
        </div>
      ) : (
        <label className="flex flex-col gap-1">
          <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Times per week</span>
          <input
            name="weeklyTarget"
            type="number"
            min={1}
            max={7}
            defaultValue={initial?.weeklyTarget ?? 3}
            className="hg-field w-20 px-3 py-2"
          />
        </label>
      )}

      <label className="flex flex-col gap-1">
        <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Streak freezes</span>
        <input
          name="freezesAllowed"
          type="number"
          min={0}
          defaultValue={initial?.freezesAllowed ?? 2}
          className="hg-field w-20 px-3 py-2"
        />
      </label>

      <button type="submit" className="hg-btn-primary px-5 py-2">{submitLabel}</button>
    </form>
  );
}
