"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";

export function HabitForm({
  action,
  initial,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  initial?: Partial<Habit>;
  submitLabel: string;
}) {
  const [type, setType] = useState(initial?.type ?? "checkbox");
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input name="emoji" defaultValue={initial?.emoji ?? ""} placeholder="emoji" className="hg-field w-16 px-2 py-2 text-center" />
      <input name="name" defaultValue={initial?.name ?? ""} placeholder="Habit name" required className="hg-field min-w-48 flex-1 px-3 py-2" />
      <select name="type" value={type} onChange={(e) => setType(e.target.value as Habit["type"])} className="hg-field px-3 py-2">
        <option value="checkbox">Checkbox</option>
        <option value="quantity">Quantity</option>
      </select>
      {type === "quantity" && (
        <>
          <input name="unit" defaultValue={initial?.unit ?? ""} placeholder="unit (min, reps)" className="hg-field w-32 px-3 py-2" />
          <input name="goal" type="number" min={0} defaultValue={initial?.goal ?? ""} placeholder="daily goal" className="hg-field w-28 px-3 py-2" />
        </>
      )}
      <input name="color" type="color" defaultValue={initial?.color ?? "#7c9c6a"} aria-label="habit color" className="hg-swatch h-10 w-12" />
      <button type="submit" className="hg-btn-primary px-5 py-2">{submitLabel}</button>
    </form>
  );
}
