export const BADGE_THRESHOLDS = [7, 30, 100] as const;
export const WEEKLY_BADGE_THRESHOLDS = [4, 12, 52] as const;

export function earnedBadges(best: number, thresholds: readonly number[] = BADGE_THRESHOLDS): number[] {
  return thresholds.filter((t) => best >= t);
}
