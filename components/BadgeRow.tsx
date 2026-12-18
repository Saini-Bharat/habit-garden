import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";
import type { PlantStage } from "@/lib/plantStage";
import { PlantIcon } from "./PlantIcon";

const BADGE_STAGES: PlantStage[] = ["sprout", "leaf", "flower"];

export function BadgeRow({ best, color, period = "day" }: { best: number; color?: string; period?: "day" | "week" }) {
  const thresholds = period === "week" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
  const unit = period === "week" ? "week" : "day";
  const earned = new Set(earnedBadges(best, thresholds));
  return (
    <div className="flex gap-2" role="list" aria-label="Streak badges">
      {thresholds.map((threshold, index) => {
        const isEarned = earned.has(threshold);
        const label = `${threshold}-${unit} streak`;
        return (
          <span
            key={threshold}
            role="listitem"
            title={isEarned ? label : `${label} (locked)`}
            aria-label={isEarned ? label : `${label} (locked)`}
            className={isEarned ? "hg-badge hg-badge-earned" : "hg-badge"}
            style={isEarned ? { color: color ?? "var(--green)" } : undefined}
          >
            <PlantIcon stage={BADGE_STAGES[index]} className="hg-badge-icon" />
          </span>
        );
      })}
    </div>
  );
}
