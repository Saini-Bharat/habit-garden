import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { BadgeRow } from "@/components/BadgeRow";
import { YearHeatmap } from "@/components/YearHeatmap";

export default async function StatsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const stats = await habitStats(userId, today);
  const overall = overallStats(stats);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Stats</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/review" className="hg-link">Review</Link>
          <Link href="/garden" className="hg-link">Garden</Link>
        </nav>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Tile label="Habits" value={overall.habits} />
        <Tile label="Days completed" value={overall.totalCompleted} />
        <Tile label="Best streak" value={overall.bestOverall} />
      </div>

      <div className="space-y-4">
        {stats.map((s) => (
          <section key={s.habitId} className="hg-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">
                {s.emoji} {s.name}{" "}
                {s.targetType === "weekly" && (
                  <em className="hg-muted text-sm font-normal">({s.weeklyTarget}x/week)</em>
                )}
              </h2>
              <div className="flex items-center gap-4 text-sm">
                <span className="hg-muted">Done {s.totalCompleted}</span>
                {s.current > 0 ? (
                  <span className="hg-streak">
                    <Flame />
                    <span className="hg-streak-num">{s.current}</span>
                  </span>
                ) : (
                  <span className="hg-muted">0</span>
                )}
                <span className="hg-muted">Best {s.best}</span>
              </div>
            </div>
            <BadgeRow best={s.best} color={s.color} period={s.targetType === "weekly" ? "week" : "day"} />
            <YearHeatmap color={s.color} completedKeys={s.completedKeys} today={today} />
          </section>
        ))}
      </div>
    </main>
  );
}

function Flame() {
  return (
    <svg className="hg-flame" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12.3 2.2c-.6 2.5-2.1 3.6-3.4 5.3-1.5 1.9-2.4 3.9-2.2 6.1.3 3.5 3 6.1 6.4 6 3.2-.1 5.6-2.8 5.6-6 0-2-.8-3.4-1.9-4.8-.7 1-.6 2.1-1.6 2.7.5-2.6-.4-5-2-6.9-.4-.5-.8-1-.9-1.7z" />
      <path
        className="hg-flame-inner"
        d="M12.3 11c-.5 1-1.6 1.7-1.6 3.1 0 1.4 1.1 2.5 2.4 2.5 1.3 0 2.3-1.1 2.3-2.4 0-1.1-.6-1.8-1.3-2.6-.3.6-.3 1.3-1 1.6.2-.9-.3-1.6-1.2-2.2z"
      />
    </svg>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="hg-card p-4 text-center">
      <div className="hg-stat-value text-5xl">{value}</div>
      <div className="hg-muted mt-1 text-xs font-semibold tracking-wide uppercase">{label}</div>
    </div>
  );
}
