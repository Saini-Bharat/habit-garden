import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { toDayKey } from "@/lib/date";

export default async function StatsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const stats = await habitStats(userId, toDayKey(new Date()));
  const overall = overallStats(stats);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Stats</h1>
        <Link href="/" className="text-sm underline">Today</Link>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Tile label="Habits" value={overall.habits} />
        <Tile label="Days completed" value={overall.totalCompleted} />
        <Tile label="Best streak" value={overall.bestOverall} />
      </div>

      <table className="w-full text-left">
        <thead>
          <tr className="border-b text-sm opacity-70">
            <th className="py-2">Habit</th>
            <th className="py-2">Done</th>
            <th className="py-2">Current</th>
            <th className="py-2">Best</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.habitId} className="border-b">
              <td className="py-2">{s.emoji} {s.name}</td>
              <td className="py-2">{s.totalCompleted}</td>
              <td className="py-2">{s.current > 0 ? `🔥 ${s.current}` : "0"}</td>
              <td className="py-2">{s.best}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border p-4 text-center">
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-xs opacity-70">{label}</div>
    </div>
  );
}
