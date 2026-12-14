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
      <input name="emoji" defaultValue={initial?.emoji ?? ""} placeholder="emoji" className="w-16 rounded-lg border px-2 py-2" />
      <input name="name" defaultValue={initial?.name ?? ""} placeholder="Habit name" required className="min-w-48 flex-1 rounded-lg border px-3 py-2" />
      <select name="type" value={type} onChange={(e) => setType(e.target.value as Habit["type"])} className="rounded-lg border px-3 py-2">
        <option value="checkbox">Checkbox</option>
        <option value="quantity">Quantity</option>
      </select>
      {type === "quantity" && (
        <>
          <input name="unit" defaultValue={initial?.unit ?? ""} placeholder="unit (min, reps)" className="w-32 rounded-lg border px-3 py-2" />
          <input name="goal" type="number" min={0} defaultValue={initial?.goal ?? ""} placeholder="daily goal" className="w-28 rounded-lg border px-3 py-2" />
        </>
      )}
      <input name="color" type="color" defaultValue={initial?.color ?? "#7c9c6a"} className="h-10 w-12 rounded-lg border" />
      <button type="submit" className="rounded-lg border px-4 py-2 font-medium">{submitLabel}</button>
    </form>
  );
}
