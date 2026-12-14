"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";
import { MonthCalendar } from "./MonthCalendar";
import { DayEditor } from "./DayEditor";

export function CalendarSection({
  year,
  month,
  total,
  completedByDay,
  habits,
  valuesByDay,
}: {
  year: number;
  month: number;
  total: number;
  completedByDay: Record<string, number>;
  habits: Habit[];
  valuesByDay: Record<string, Record<string, boolean | number>>;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <MonthCalendar year={year} month={month} total={total} completedByDay={completedByDay} onPick={setPicked} />
      {picked && (
        <DayEditor
          date={picked}
          habits={habits}
          valuesByHabit={valuesByDay[picked] ?? {}}
          onClose={() => setPicked(null)}
        />
      )}
    </div>
  );
}
