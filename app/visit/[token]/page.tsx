import { notFound } from "next/navigation";
import Link from "next/link";
import { getUserByGardenShareToken } from "@/lib/users";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { PlantGarden } from "@/components/PlantGarden";

export default async function VisitPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const owner = await getUserByGardenShareToken(token);
  if (!owner) notFound();

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const stats = await habitStats(owner.id, today);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header>
        <p className="hg-eyebrow">habit garden</p>
        <h1 className="hg-display text-5xl">{owner.name ? `${owner.name}'s garden` : "A garden"}</h1>
      </header>

      {stats.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">This garden does not have any habits yet.</p>
        </div>
      ) : (
        <PlantGarden stats={stats} />
      )}

      <p className="hg-muted text-center text-sm">
        Grown with Habit Garden. <Link className="hg-link" href="/signup">Make your own.</Link>
      </p>
    </main>
  );
}
