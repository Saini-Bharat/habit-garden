"use client";

import type { Habit } from "@/lib/habits";
import { HabitRow } from "./HabitRow";

export function DayEditor({
  date,
  habits,
  valuesByHabit,
  onClose,
}: {
  date: string;
  habits: Habit[];
  valuesByHabit: Record<string, boolean | number>;
  onClose: () => void;
}) {
  return (
    <div className="rounded-2xl border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">Editing {date}</h3>
        <button type="button" className="text-sm underline" onClick={onClose}>Close</button>
      </div>
      <ul className="space-y-3">
        {habits.map((h) => (
          <HabitRow key={h._id} habit={h} date={date} todayValue={valuesByHabit[h._id] ?? null} streak={0} />
        ))}
      </ul>
    </div>
  );
}
