"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";
import { HabitForm } from "./HabitForm";

export function HabitAdminRow({
  habit,
  updateAction,
  archiveAction,
  upAction,
  downAction,
}: {
  habit: Habit;
  updateAction: (formData: FormData) => void;
  archiveAction: (formData: FormData) => void;
  upAction?: (formData: FormData) => void;
  downAction?: (formData: FormData) => void;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="hg-card-tight px-4 py-3" style={{ opacity: habit.archived ? 0.5 : 1 }}>
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">
          {habit.emoji} {habit.name}{" "}
          {habit.type === "quantity" && (
            <em className="hg-muted text-sm font-normal">
              ({habit.goal ?? "no"} {habit.unit})
            </em>
          )}
        </span>
        <div className="flex items-center gap-2">
          {upAction ? (
            <form action={upAction}>
              <button className="hg-btn px-2 py-1 text-sm" type="submit" aria-label={`Move ${habit.name} up`}>
                ↑
              </button>
            </form>
          ) : (
            <button className="hg-btn px-2 py-1 text-sm" type="button" disabled aria-label={`Move ${habit.name} up`}>
              ↑
            </button>
          )}
          {downAction ? (
            <form action={downAction}>
              <button className="hg-btn px-2 py-1 text-sm" type="submit" aria-label={`Move ${habit.name} down`}>
                ↓
              </button>
            </form>
          ) : (
            <button className="hg-btn px-2 py-1 text-sm" type="button" disabled aria-label={`Move ${habit.name} down`}>
              ↓
            </button>
          )}
          <button type="button" className="hg-link text-sm" onClick={() => setEditing((v) => !v)}>
            {editing ? "Cancel" : "Edit"}
          </button>
          <form action={archiveAction}>
            <button className="hg-link text-sm" type="submit">
              {habit.archived ? "Unarchive" : "Archive"}
            </button>
          </form>
        </div>
      </div>
      {editing && (
        <div className="mt-3 border-t-[1.5px] border-dashed pt-3" style={{ borderColor: "var(--line)" }}>
          <HabitForm action={updateAction} initial={habit} submitLabel="Save" />
        </div>
      )}
    </li>
  );
}
