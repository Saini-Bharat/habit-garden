import type { Habit } from "./habits";
import type { HabitStat } from "./stats";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function buildCoachSummary(habits: Habit[], stats: HabitStat[], today: string): string {
  const byId = new Map(stats.map((s) => [s.habitId, s]));
  const lines = habits.map((h) => {
    const s = byId.get(h._id);
    const kind = h.type === "quantity" ? `quantity (${h.goal ?? "no"} ${h.unit ?? ""})` : "checkbox";
    const due = h.schedule.length === 7 ? "daily" : `days ${h.schedule.join(",")}`;
    return `- ${h.name}: ${kind}, due ${due}; current streak ${s?.current ?? 0}, best ${s?.best ?? 0}, ${s?.totalCompleted ?? 0} days done`;
  });
  return `Today is ${today}. The user has ${habits.length} active habit(s):\n${lines.join("\n")}`;
}

export type NormalizedHabit = {
  name: string;
  type: "checkbox" | "quantity";
  unit?: string;
  goal?: number;
  schedule: number[];
};

export function normalizeParsedHabit(rawJson: string): NormalizedHabit | null {
  let data: unknown;
  try {
    data = JSON.parse(rawJson);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  const name = typeof d.name === "string" ? d.name.trim() : "";
  if (!name) return null;
  const type = d.type === "quantity" ? "quantity" : "checkbox";
  const scheduleRaw = Array.isArray(d.schedule)
    ? d.schedule.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    : [];
  const schedule = scheduleRaw.length ? [...new Set(scheduleRaw)] : ALL_DAYS;
  const result: NormalizedHabit = { name, type, schedule };
  if (typeof d.unit === "string" && d.unit.trim()) result.unit = d.unit.trim();
  if (typeof d.goal === "number" && Number.isFinite(d.goal)) result.goal = d.goal;
  return result;
}
