"use client";

import { useTransition } from "react";
import type { Habit } from "@/lib/habits";
import { setLogAction } from "@/actions/logs";
import { QuantityStepper } from "./QuantityStepper";
import { StreakChip } from "./StreakChip";

export function HabitRow({
  habit,
  date,
  todayValue,
  streak,
  restDay = false,
  streakUnit = "day",
}: {
  habit: Habit;
  date: string;
  todayValue: boolean | number | null;
  streak: number;
  restDay?: boolean;
  streakUnit?: "day" | "week";
}) {
  const [pending, startTransition] = useTransition();

  function save(value: boolean | number) {
    startTransition(() => {
      void setLogAction({ habitId: habit._id, date, type: habit.type, value, goal: habit.goal });
    });
  }

  return (
    <li className="hg-row flex items-center justify-between px-4 py-3" style={{ borderLeftColor: habit.color ?? undefined }}>
      <div className="flex items-center gap-3">
        <span className="text-xl">{habit.emoji}</span>
        <span className="font-semibold">{habit.name}</span>
        {restDay && <span className="hg-tag">rest day</span>}
      </div>
      <div className="flex items-center gap-4">
        <StreakChip days={streak} unit={streakUnit} />
        {habit.type === "checkbox" ? (
          <button
            type="button"
            aria-pressed={todayValue === true}
            aria-label={todayValue === true ? `mark ${habit.name} not done` : `mark ${habit.name} done`}
            className="hg-check-btn h-9 w-9"
            disabled={pending}
            onClick={() => save(todayValue === true ? false : true)}
          >
            <svg className="hg-check-mark" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4.5 12.8c1.6 1.4 2.9 3 4.2 4.9 2.3-5 5.3-8.9 9.6-12.4" />
            </svg>
          </button>
        ) : (
          <QuantityStepper
            value={typeof todayValue === "number" ? todayValue : 0}
            goal={habit.goal}
            unit={habit.unit}
            onChange={async (next) => save(next)}
          />
        )}
      </div>
    </li>
  );
}
