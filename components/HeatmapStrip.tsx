import { addDays, toDayKey } from "@/lib/date";
import { currentStreak } from "@/lib/streaks";
import { StreakChip } from "./StreakChip";

export function HeatmapStrip({
  habitName,
  color,
  completedKeys,
  days = 30,
}: {
  habitName: string;
  color?: string;
  completedKeys: string[];
  days?: number;
}) {
  const today = toDayKey(new Date());
  const done = new Set(completedKeys);
  const cells = Array.from({ length: days }, (_, i) => addDays(today, -(days - 1 - i)));
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className="hg-heat-label w-28 truncate text-sm">{habitName}</span>
      <div className="flex flex-1 gap-0.5">
        {cells.map((key) => (
          <span
            key={key}
            className="hg-heat-cell h-4 flex-1"
            title={key}
            style={{ background: done.has(key) ? (color ?? "var(--heat)") : "transparent" }}
          />
        ))}
      </div>
      <StreakChip days={currentStreak(completedKeys, today)} />
    </div>
  );
}
