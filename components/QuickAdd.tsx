"use client";
import { useState, useTransition } from "react";
import { parseHabitTextAction } from "@/actions/ai";
import { createHabitAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import type { Habit } from "@/lib/habits";

export function QuickAdd() {
  const [text, setText] = useState("");
  const [initial, setInitial] = useState<Partial<Habit> | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="mb-4">
      <div className="flex gap-2">
        <input aria-label="Describe a habit" className="hg-field flex-1" placeholder="Describe a habit, e.g. practice flute 20 min every weekday" value={text} onChange={(e) => setText(e.target.value)} />
        <button
          type="button"
          className="hg-btn text-sm"
          disabled={pending || !text.trim()}
          onClick={() => startTransition(async () => {
            const { habit } = await parseHabitTextAction(text);
            setInitial(habit ? (habit as Partial<Habit>) : null);
          })}
        >
          {pending ? "Reading" : "Fill from text"}
        </button>
      </div>
      {initial ? (
        <div className="mt-4">
          <HabitForm key={JSON.stringify(initial)} action={createHabitAction} initial={initial} submitLabel="Add" />
        </div>
      ) : null}
    </div>
  );
}
