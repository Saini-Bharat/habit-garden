import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "@/lib/badges";
import { plantStage } from "@/lib/plantStage";
import { PlantIcon } from "@/components/PlantIcon";
import type { HabitStat } from "@/lib/stats";

// Keep this a server component (no "use client"). It's rendered on the
// public, unauthenticated /visit/[token] page with the owner's full
// HabitStat[] as a prop, including completedKeys; a client component would
// ship that entire history to the visitor's browser instead of just the
// rendered HTML.
export function PlantGarden({ stats }: { stats: HabitStat[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {stats.map((s) => {
        const thresholds = s.targetType === "weekly" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
        const stage = plantStage(s.current, s.best, thresholds);
        const dormant = stage === "seed" || stage === "wilted";
        const unit = s.targetType === "weekly" ? "week" : "day";
        return (
          <div key={s.habitId} className="hg-card flex flex-col items-center gap-2 p-4 text-center">
            <span className="text-sm font-semibold">{s.emoji} {s.name}</span>
            <span
              className={dormant ? "hg-plant hg-plant-dormant" : "hg-plant"}
              style={dormant ? undefined : { color: s.color ?? "var(--green)" }}
            >
              <PlantIcon stage={stage} className="hg-plant-icon" />
            </span>
            <span className="hg-muted text-xs">
              {s.current > 0 ? `${s.current} ${s.current === 1 ? unit : `${unit}s`} going` : "not growing yet"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
