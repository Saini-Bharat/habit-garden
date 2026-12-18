"use server";

import { ownerUserId } from "@/auth";
import { enableGardenShare, disableGardenShare, regenerateGardenShare } from "@/lib/users";

async function requireUser(): Promise<string> {
  const uid = await ownerUserId();
  if (!uid) throw new Error("Not authenticated");
  return uid;
}

export async function enableGardenShareAction(): Promise<{ token: string }> {
  const userId = await requireUser();
  const token = await enableGardenShare(userId);
  return { token };
}

export async function disableGardenShareAction(): Promise<void> {
  const userId = await requireUser();
  await disableGardenShare(userId);
}

export async function regenerateGardenShareAction(): Promise<{ token: string }> {
  const userId = await requireUser();
  const token = await regenerateGardenShare(userId);
  return { token };
}
