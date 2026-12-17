import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";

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
            <BadgeIcon index={index} />
          </span>
        );
      })}
    </div>
  );
}

function BadgeIcon({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21v-9" />
        <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" />
        <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="M12 13c-2-5-6-7-9-6 0 5 3 9 9 8" />
        <path d="M12 11c1-3 3-4 5-4 0 3-1 5-5 5" />
      </svg>
    );
  }
  return (
    <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="2.4" />
      <circle cx="9" cy="12" r="2.4" />
      <circle cx="15" cy="12" r="2.4" />
      <circle cx="12" cy="14" r="2.4" />
      <path d="M12 21v-6" />
    </svg>
  );
}
