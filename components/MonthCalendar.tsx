"use client";

import { monthGrid } from "@/lib/date";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function MonthCalendar({
  year,
  month,
  completedByDay,
  total,
  onPick,
}: {
  year: number;
  month: number;
  completedByDay: Record<string, number>;
  total: number;
  onPick: (dayKey: string) => void;
}) {
  const grid = monthGrid(year, month);
  return (
    <div className="rounded-2xl border p-4">
      <div className="mb-2 grid grid-cols-7 text-center text-xs opacity-60">
        {WEEKDAYS.map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {grid.flat().map((key, i) =>
          key === null ? (
            <div key={i} />
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              className="aspect-square rounded-lg border text-xs"
              style={{
                opacity: 0.35 + 0.65 * (total ? (completedByDay[key] ?? 0) / total : 0),
                background: (completedByDay[key] ?? 0) > 0 ? "#7c9c6a" : "transparent",
              }}
              title={`${key}: ${completedByDay[key] ?? 0}/${total}`}
            >
              {Number(key.slice(-2))}
            </button>
          )
        )}
      </div>
    </div>
  );
}
