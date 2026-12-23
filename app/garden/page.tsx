import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { listHabits } from "@/lib/habits";
import { getLogsInRange } from "@/lib/logs";
import { buildYearlyReview } from "@/lib/yearlyReview";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { getGardenShareToken } from "@/lib/users";
import { toGardenPlants } from "@/lib/gardenPlants";
import { PlantGarden } from "@/components/PlantGarden";
import { Garden3DLoader } from "@/components/Garden3DLoader";
import { GardenShareControl } from "@/components/GardenShareControl";

export default async function GardenPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const stats = await habitStats(userId, today);
  const habits = await listHabits(userId, { includeArchived: true });
  const todayLogs = await getLogsInRange(userId, today, today);
  const shareToken = await getGardenShareToken(userId);
  const overall = overallStats(stats);
  const review = buildYearlyReview(stats, year);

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

      <GardenShareControl token={shareToken} />

      {stats.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">Your garden is empty for now. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <Garden3DLoader
          plants={toGardenPlants(stats, habits, todayLogs)}
          today={today}
          stats={stats}
          overall={overall}
          review={review}
          habits={habits}
          fallback={<PlantGarden stats={stats} />}
        />
      )}
    </main>
  );
}
