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
      <h1 className="mb-6 text-2xl font-bold">Your habits</h1>
      <section className="mb-8 rounded-2xl border p-4">
        <h2 className="mb-3 font-semibold">Add a habit</h2>
        <HabitForm action={createHabitAction} submitLabel="Add" />
      </section>
      <ul className="space-y-2">
        {habits.map((h) => (
          <li key={h._id} className="flex items-center justify-between rounded-xl border px-4 py-3" style={{ opacity: h.archived ? 0.5 : 1 }}>
            <span>{h.emoji} {h.name} {h.type === "quantity" && <em className="text-sm opacity-70">({h.goal ?? "no"} {h.unit})</em>}</span>
            <form action={archiveHabitAction.bind(null, h._id, !h.archived)}>
              <button className="text-sm underline" type="submit">{h.archived ? "Unarchive" : "Archive"}</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
