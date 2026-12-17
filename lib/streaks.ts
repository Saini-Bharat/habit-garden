import { addDays, weekday } from "./date";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function isDue(dayKey: string, schedule: number[] = ALL_DAYS): boolean {
  const s = schedule.length ? schedule : ALL_DAYS;
  return s.includes(weekday(dayKey));
}

function prevDueDay(dayKey: string, schedule: number[]): string {
  const s = schedule.length ? schedule : ALL_DAYS;
  let k = addDays(dayKey, -1);
  let guard = 0;
  while (!s.includes(weekday(k)) && guard++ < 14) k = addDays(k, -1);
  return k;
}

export function currentStreak(
  completedKeys: string[],
  todayKey: string,
  schedule: number[] = ALL_DAYS,
  freezesAllowed = 0,
  refillEveryDays = 0
): number {
  const s = schedule.length ? schedule : ALL_DAYS;
  const set = new Set(completedKeys);
  let cursor = isDue(todayKey, s) ? todayKey : prevDueDay(todayKey, s);
  if (cursor === todayKey && !set.has(todayKey)) cursor = prevDueDay(todayKey, s);
  let streak = 0;
  let available = freezesAllowed;
  let sinceUse = 0;
  let guard = 0;
  while (guard++ < 3660) {
    if (set.has(cursor)) {
      streak++;
      sinceUse++;
      if (refillEveryDays > 0 && available < freezesAllowed && sinceUse >= refillEveryDays) {
        available++;
        sinceUse = 0;
      }
    } else if (available > 0) {
      available--;
      sinceUse = 0;
    } else {
      break;
    }
    cursor = prevDueDay(cursor, s);
  }
  return streak;
}

export function bestStreak(completedKeys: string[], schedule: number[] = ALL_DAYS): number {
  const unique = [...new Set(completedKeys)].sort();
  if (unique.length === 0) return 0;
  const s = schedule.length ? schedule : ALL_DAYS;
  const cset = new Set(unique);
  let best = 0;
  let run = 0;
  let cursor = unique[0];
  const last = unique[unique.length - 1];
  let guard = 0;
  while (cursor <= last && guard++ < 36600) {
    if (s.includes(weekday(cursor))) {
      if (cset.has(cursor)) {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    cursor = addDays(cursor, 1);
  }
  return best;
}
