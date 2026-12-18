import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { getLogsInRange, getCompletedKeys } from "@/lib/logs";
import { habitCurrentStreak, habitIsDue, habitStreakUnit } from "@/lib/habitStreaks";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { getUserById } from "@/lib/users";
import { HabitRow } from "@/components/HabitRow";
import { CalendarSection } from "@/components/CalendarSection";
import { HeatmapStrip } from "@/components/HeatmapStrip";
import { VerifyBanner } from "@/components/VerifyBanner";
import { CoachCard } from "@/components/CoachCard";

export default async function HomePage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const account = await getUserById(userId);

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const [year, month] = today.split("-").map(Number);
  const monthFrom = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthTo = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const monthLogs = await getLogsInRange(userId, monthFrom, monthTo);

  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));

  const completedByDay: Record<string, number> = {};
  const valuesByDay: Record<string, Record<string, boolean | number>> = {};
  for (const l of monthLogs) {
    valuesByDay[l.date] = valuesByDay[l.date] ?? {};
    valuesByDay[l.date][l.habitId] = l.value;
    if (l.completed) completedByDay[l.date] = (completedByDay[l.date] ?? 0) + 1;
  }

  const completedKeysByHabit = new Map<string, string[]>();
  for (const h of habits) completedKeysByHabit.set(h._id, await getCompletedKeys(userId, h._id));

  const streakByHabit = new Map<string, number>();
  for (const h of habits) {
    streakByHabit.set(h._id, habitCurrentStreak(h, completedKeysByHabit.get(h._id) ?? [], today));
  }

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      {account && !account.emailVerified ? <VerifyBanner /> : null}
      <CoachCard />
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Today</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/review">Review</Link>
          <Link className="hg-link" href="/garden">Garden</Link>
        </nav>
      </header>

      {habits.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">Your garden is empty for now. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {habits.map((h) => (
              <HabitRow
                key={h._id}
                habit={h}
                date={today}
                todayValue={valueByHabit.get(h._id) ?? null}
                streak={streakByHabit.get(h._id) ?? 0}
                restDay={!habitIsDue(h, today)}
                streakUnit={habitStreakUnit(h)}
              />
            ))}
          </ul>

          <section>
            <h2 className="hg-display mb-3 text-3xl">This month</h2>
            <CalendarSection
              year={year}
              month={month}
              total={habits.length}
              completedByDay={completedByDay}
              habits={habits}
              valuesByDay={valuesByDay}
            />
          </section>

          <section>
            <h2 className="hg-display mb-3 text-3xl">Last 30 days</h2>
            <div className="hg-card p-4">
              {habits.map((h) => (
                <HeatmapStrip
                  key={h._id}
                  habitName={h.name}
                  color={h.color}
                  completedKeys={completedKeysByHabit.get(h._id) ?? []}
                  today={today}
                  streak={streakByHabit.get(h._id) ?? 0}
                  unit={habitStreakUnit(h)}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
