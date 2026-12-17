import { addDays, weekKey } from "./date";

function countsByWeek(completedKeys: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of completedKeys) {
    const wk = weekKey(key);
    counts.set(wk, (counts.get(wk) ?? 0) + 1);
  }
  return counts;
}

export function currentWeeklyStreak(
  completedKeys: string[],
  todayKey: string,
  target: number,
  freezesAllowed = 0,
  refillEveryWeeks = 0
): number {
  const counts = countsByWeek(completedKeys);
  let cursor = weekKey(todayKey);
  if ((counts.get(cursor) ?? 0) < target) cursor = addDays(cursor, -7);
  let streak = 0;
  let available = freezesAllowed;
  let sinceUse = 0;
  let guard = 0;
  while (guard++ < 1200) {
    const count = counts.get(cursor) ?? 0;
    if (count >= target) {
      streak++;
      sinceUse++;
      if (refillEveryWeeks > 0 && available < freezesAllowed && sinceUse >= refillEveryWeeks) {
        available++;
        sinceUse = 0;
      }
    } else if (available > 0) {
      available--;
      sinceUse = 0;
    } else {
      break;
    }
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export function bestWeeklyStreak(completedKeys: string[], target: number): number {
  if (completedKeys.length === 0) return 0;
  const counts = countsByWeek(completedKeys);
  const weeks = [...counts.keys()].sort();
  let best = 0;
  let run = 0;
  let cursor = weeks[0];
  const last = weeks[weeks.length - 1];
  let guard = 0;
  while (cursor <= last && guard++ < 1200) {
    const count = counts.get(cursor) ?? 0;
    if (count >= target) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
    cursor = addDays(cursor, 7);
  }
  return best;
}
