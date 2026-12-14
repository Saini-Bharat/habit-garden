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
}: {
  habit: Habit;
  date: string;
  todayValue: boolean | number | null;
  streak: number;
}) {
  const [pending, startTransition] = useTransition();

  function save(value: boolean | number) {
    startTransition(() => {
      void setLogAction({ habitId: habit._id, date, type: habit.type, value, goal: habit.goal });
    });
  }

  return (
    <li className="flex items-center justify-between rounded-2xl border px-4 py-3" style={{ borderColor: habit.color ?? undefined }}>
      <div className="flex items-center gap-3">
        <span className="text-xl">{habit.emoji}</span>
        <span className="font-medium">{habit.name}</span>
      </div>
      <div className="flex items-center gap-4">
        <StreakChip days={streak} />
        {habit.type === "checkbox" ? (
          <button
            type="button"
            aria-pressed={todayValue === true}
            className={`h-9 w-9 rounded-full border text-lg ${todayValue === true ? "bg-black text-white" : ""}`}
            disabled={pending}
            onClick={() => save(todayValue === true ? false : true)}
          >
            ✓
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
