export const BADGE_THRESHOLDS = [7, 30, 100] as const;

export function earnedBadges(best: number): number[] {
  return BADGE_THRESHOLDS.filter((t) => best >= t);
}
