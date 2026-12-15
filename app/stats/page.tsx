import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";

export default async function StatsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const stats = await habitStats(userId, toDayKeyTz(new Date(), tz));
  const overall = overallStats(stats);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Stats</h1>
        </div>
        <Link href="/" className="hg-link text-sm">Today</Link>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Tile label="Habits" value={overall.habits} />
        <Tile label="Days completed" value={overall.totalCompleted} />
        <Tile label="Best streak" value={overall.bestOverall} />
      </div>

      <table className="hg-table w-full text-left text-sm">
        <thead>
          <tr>
            <th className="py-2">Habit</th>
            <th className="py-2">Done</th>
            <th className="py-2">Current</th>
            <th className="py-2">Best</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.habitId}>
              <td className="py-2.5 font-semibold">{s.emoji} {s.name}</td>
              <td className="py-2.5">{s.totalCompleted}</td>
              <td className="py-2.5">
                {s.current > 0 ? (
                  <span className="hg-streak">
                    <Flame />
                    <span className="hg-streak-num">{s.current}</span>
                  </span>
                ) : (
                  <span className="hg-muted">0</span>
                )}
              </td>
              <td className="py-2.5">{s.best}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
