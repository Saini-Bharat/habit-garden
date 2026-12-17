"use server";

import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { habitStats } from "@/lib/stats";
import { getCachedInsight, setCachedInsight } from "@/lib/users";
import { coachInsight, parseHabitText } from "@/lib/ai";
import { buildCoachSummary, normalizeParsedHabit, type NormalizedHabit } from "@/lib/coach";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";

const CACHE_MS = 6 * 60 * 60 * 1000;

export async function getCoachInsightAction(): Promise<{ insight: string }> {
  const userId = await ownerUserId();
  if (!userId) throw new Error("Not authenticated");
  const cached = await getCachedInsight(userId);
  if (cached && Date.now() - cached.at.getTime() < CACHE_MS) return { insight: cached.text };

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const habits = await listHabits(userId);
  if (habits.length === 0) return { insight: "Add a habit or two, then come back for your first insight." };
  const stats = await habitStats(userId, today);
  const insight = await coachInsight(buildCoachSummary(habits, stats, today));
  if (insight) await setCachedInsight(userId, insight);
  return { insight };
}

export async function parseHabitTextAction(text: string): Promise<{ habit: NormalizedHabit | null }> {
  const userId = await ownerUserId();
  if (!userId) throw new Error("Not authenticated");
  if (!text.trim()) return { habit: null };
  const raw = await parseHabitText(text.trim());
  return { habit: normalizeParsedHabit(raw) };
}
