"use server";

import { revalidatePath } from "next/cache";
import { ownerUserId } from "@/auth";
import { setLog } from "@/lib/logs";
import { getHabit } from "@/lib/habits";
import type { HabitType } from "@/lib/habits";

export async function setLogAction(input: {
  habitId: string;
  date: string;
  type: HabitType;
  value: boolean | number;
  goal?: number;
}): Promise<void> {
  const userId = await ownerUserId();
  if (!userId) throw new Error("Not authenticated");
  const habit = await getHabit(userId, input.habitId);
  if (!habit) throw new Error("Habit not found");
  await setLog({
    userId,
    habitId: input.habitId,
    date: input.date,
    type: habit.type,
    value: input.value,
    goal: habit.goal,
  });
  revalidatePath("/");
  revalidatePath("/stats");
  revalidatePath("/garden");
}
