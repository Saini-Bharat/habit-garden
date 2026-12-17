"use client";
import { useState, useTransition } from "react";
import { parseHabitTextAction } from "@/actions/ai";
import { createHabitAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import type { Habit } from "@/lib/habits";

export function QuickAdd() {
  const [text, setText] = useState("");
  const [initial, setInitial] = useState<Partial<Habit> | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div className="mb-4">
      <div className="flex gap-2">
        <input
          aria-label="Describe a habit"
          className="hg-field flex-1"
          placeholder="Describe a habit, e.g. practice flute 20 min every weekday"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="button"
          className="hg-btn text-sm"
          disabled={pending || !text.trim()}
          onClick={() =>
            startTransition(async () => {
              setError("");
              try {
                const { habit } = await parseHabitTextAction(text);
                if (habit) setInitial(habit as Partial<Habit>);
                else setError("Could not read that as a habit. Try rephrasing, or fill the form below.");
              } catch {
                setError("Could not read that right now. Try again in a bit.");
              }
            })
          }
        >
          {pending ? "Reading" : "Fill from text"}
        </button>
      </div>
      {error ? <p className="mt-2 text-sm" style={{ color: "var(--ember)" }}>{error}</p> : null}
      {initial ? (
        <div className="mt-4">
          <HabitForm key={JSON.stringify(initial)} action={createHabitAction} initial={initial} submitLabel="Add" />
        </div>
      ) : null}
    </div>
  );
}
