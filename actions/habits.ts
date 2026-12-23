"use server";

import { revalidatePath } from "next/cache";
import { ownerUserId } from "@/auth";
import { createHabit, updateHabit, setArchived, reorderHabits, type HabitType } from "@/lib/habits";

async function requireUser(): Promise<string> {
  const uid = await ownerUserId();
  if (!uid) throw new Error("Not authenticated");
  return uid;
}

function parseHabit(formData: FormData) {
  const type = String(formData.get("type")) as HabitType;
  const goalRaw = formData.get("goal");
  const targetType: "schedule" | "weekly" = formData.get("targetType") === "weekly" ? "weekly" : "schedule";
  const scheduleRaw = formData
    .getAll("schedule")
    .map((d) => Number(d))
    .filter((n) => !Number.isNaN(n));
  const freezesRaw = formData.get("freezesAllowed");
  const weeklyTargetRaw = formData.get("weeklyTarget");
  return {
    name: String(formData.get("name") ?? "").trim(),
    type,
    emoji: (formData.get("emoji") as string) || undefined,
    color: (formData.get("color") as string) || undefined,
    unit: type === "quantity" ? (formData.get("unit") as string) || undefined : undefined,
    goal: type === "quantity" && goalRaw ? Number(goalRaw) : undefined,
    schedule: scheduleRaw.length ? scheduleRaw : [0, 1, 2, 3, 4, 5, 6],
    freezesAllowed: freezesRaw != null && freezesRaw !== "" ? Math.max(0, Number(freezesRaw)) : 2,
    targetType,
    weeklyTarget: targetType === "weekly" && weeklyTargetRaw != null && weeklyTargetRaw !== ""
      ? Math.max(1, Number(weeklyTargetRaw))
      : undefined,
  };
}

export async function createHabitAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const input = parseHabit(formData);
  if (!input.name) throw new Error("Name is required");
  await createHabit({ userId, ...input });
  revalidatePath("/");
  revalidatePath("/habits");
  revalidatePath("/garden");
}

export async function updateHabitAction(id: string, formData: FormData): Promise<void> {
  const userId = await requireUser();
  await updateHabit(userId, id, parseHabit(formData));
  revalidatePath("/");
  revalidatePath("/habits");
  revalidatePath("/garden");
}

export async function archiveHabitAction(id: string, archived: boolean): Promise<void> {
  const userId = await requireUser();
  await setArchived(userId, id, archived);
  revalidatePath("/");
  revalidatePath("/habits");
  revalidatePath("/garden");
}

export async function reorderHabitsAction(orderedIds: string[]): Promise<void> {
  const userId = await requireUser();
  await reorderHabits(userId, orderedIds);
  revalidatePath("/");
  revalidatePath("/habits");
  revalidatePath("/garden");
}
