import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "@/lib/badges";
import { plantStage } from "@/lib/plantStage";
import { PlantIcon } from "@/components/PlantIcon";

export default async function GardenPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const stats = await habitStats(userId, today);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Your garden</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/">Today</Link>
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/review">Review</Link>
        </nav>
      </header>

      {stats.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">Your garden is empty for now. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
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
      )}
    </main>
  );
}
