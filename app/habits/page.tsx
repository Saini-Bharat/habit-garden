import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { createHabitAction, archiveHabitAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import { redirect } from "next/navigation";

export default async function HabitsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");
  const habits = await listHabits(userId, { includeArchived: true });

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Your habits</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/stats" className="hg-link">Stats</Link>
        </nav>
      </header>
      <section className="hg-card mb-8 p-4">
        <h2 className="hg-display mb-3 text-2xl">Add a habit</h2>
        <HabitForm action={createHabitAction} submitLabel="Add" />
      </section>
      <ul className="space-y-2">
        {habits.map((h) => (
          <li key={h._id} className="hg-card-tight flex items-center justify-between px-4 py-3" style={{ opacity: h.archived ? 0.5 : 1 }}>
            <span className="font-semibold">{h.emoji} {h.name} {h.type === "quantity" && <em className="hg-muted text-sm font-normal">({h.goal ?? "no"} {h.unit})</em>}</span>
            <form action={archiveHabitAction.bind(null, h._id, !h.archived)}>
              <button className="hg-link text-sm" type="submit">{h.archived ? "Unarchive" : "Archive"}</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
