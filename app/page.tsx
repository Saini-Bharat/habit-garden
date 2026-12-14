import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { getLogsInRange, getCompletedKeys } from "@/lib/logs";
import { currentStreak } from "@/lib/streaks";
import { toDayKey } from "@/lib/date";
import { HabitRow } from "@/components/HabitRow";

export default async function HomePage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const today = toDayKey(new Date());
  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));

  const streaks = await Promise.all(
    habits.map(async (h) => [h._id, currentStreak(await getCompletedKeys(userId, h._id), today)] as const)
  );
  const streakByHabit = new Map(streaks);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Today</h1>
        <nav className="flex gap-4 text-sm underline">
          <Link href="/stats">Stats</Link>
          <Link href="/habits">Habits</Link>
        </nav>
      </header>
      {habits.length === 0 ? (
        <p className="opacity-70">No habits yet. <Link className="underline" href="/habits">Add your first one.</Link></p>
      ) : (
        <ul className="space-y-3">
          {habits.map((h) => (
            <HabitRow
              key={h._id}
              habit={h}
              date={today}
              todayValue={valueByHabit.get(h._id) ?? null}
              streak={streakByHabit.get(h._id) ?? 0}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
