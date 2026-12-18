import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { buildYearlyReview } from "@/lib/yearlyReview";
import { BadgeRow } from "@/components/BadgeRow";

export default async function ReviewPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const stats = await habitStats(userId, today);
  const review = buildYearlyReview(stats, year);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">This year</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/">Today</Link>
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/garden">Garden</Link>
        </nav>
      </header>

      {review.habits.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">No habits yet this year. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Tile label="Days logged" value={review.totalDaysThisYear} />
            <Tile
              label="Longest streak"
              value={review.longestStreak ? review.longestStreak.value : 0}
              suffix={review.longestStreak ? (review.longestStreak.value === 1 ? review.longestStreak.unit : `${review.longestStreak.unit}s`) : undefined}
            />
            <Tile label="Habits" value={review.habits.length} />
          </div>

          <div className="text-right">
            <a className="hg-link text-sm" href="/review/card" download="habit-garden-year.png">Download a shareable card</a>
          </div>

          {review.topHabit ? (
            <div className="hg-card p-4">
              <p className="hg-eyebrow">top habit</p>
              <p className="hg-display text-3xl">
                {review.topHabit.emoji} {review.topHabit.name}
              </p>
              <p className="hg-muted text-sm">{review.topHabit.totalThisYear} days logged this year</p>
            </div>
          ) : null}

          <div className="space-y-4">
            {review.habits.map((h) => (
              <section key={h.habitId} className="hg-card space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">{h.emoji} {h.name}</h2>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="hg-muted">{h.totalThisYear} days this year</span>
                    <span className="hg-muted">
                      Best this year: {h.bestStreakThisYear} {h.bestStreakThisYear === 1 ? h.unit : `${h.unit}s`}
                    </span>
                  </div>
                </div>
                <BadgeRow best={h.best} color={h.color} period={h.unit === "week" ? "week" : "day"} />
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function Tile({ label, value, suffix }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="hg-card p-4 text-center">
      <div className="hg-stat-value text-5xl">{value}</div>
      <div className="hg-muted mt-1 text-xs font-semibold tracking-wide uppercase">
        {label}{suffix ? ` ${suffix}` : ""}
      </div>
    </div>
  );
}
