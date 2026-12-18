import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { PlantGarden } from "@/components/PlantGarden";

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
        <PlantGarden stats={stats} />
      )}
    </main>
  );
}
