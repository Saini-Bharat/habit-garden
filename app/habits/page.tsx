import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { createHabitAction, updateHabitAction, archiveHabitAction, reorderHabitsAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import { HabitAdminRow } from "@/components/HabitAdminRow";
import { QuickAdd } from "@/components/QuickAdd";
import { redirect } from "next/navigation";

export default async function HabitsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");
  const habits = await listHabits(userId, { includeArchived: true });
  const ids = habits.map((h) => h._id);

  function swapped(i: number, j: number): string[] {
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  }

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
          <Link href="/review" className="hg-link">Review</Link>
          <Link href="/garden" className="hg-link">Garden</Link>
        </nav>
      </header>
      <QuickAdd />
      <section className="hg-card mb-8 p-4">
        <h2 className="hg-display mb-3 text-2xl">Add a habit</h2>
        <HabitForm action={createHabitAction} submitLabel="Add" />
      </section>
      <ul className="space-y-2">
        {habits.map((h, i) => (
          <HabitAdminRow
            key={h._id}
            habit={h}
            updateAction={updateHabitAction.bind(null, h._id)}
            archiveAction={archiveHabitAction.bind(null, h._id, !h.archived)}
            upAction={i > 0 ? reorderHabitsAction.bind(null, swapped(i, i - 1)) : undefined}
            downAction={i < habits.length - 1 ? reorderHabitsAction.bind(null, swapped(i, i + 1)) : undefined}
          />
        ))}
      </ul>
    </main>
  );
}
