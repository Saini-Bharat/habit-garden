"use client";

import { createHabitAction, updateHabitAction, archiveHabitAction, reorderHabitsAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import { HabitAdminRow } from "@/components/HabitAdminRow";
import { QuickAdd } from "@/components/QuickAdd";
import type { Habit } from "@/lib/habits";

export function ShedPanel({ habits }: { habits: Habit[] }) {
  const ids = habits.map((h) => h._id);

  function swapped(i: number, j: number): string[] {
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  }

  return (
    <div className="space-y-6">
      <QuickAdd />
      <section className="hg-card p-4">
        <h3 className="hg-display mb-3 text-2xl">Add a habit</h3>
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
    </div>
  );
}
