"use server";

import { revalidatePath } from "next/cache";
import { ownerUserId } from "@/auth";
import { setLog } from "@/lib/logs";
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
  await setLog({ userId, ...input });
  revalidatePath("/");
  revalidatePath("/stats");
}
