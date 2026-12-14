export function StreakChip({ days }: { days: number }) {
  if (days <= 0) return <span className="text-sm opacity-50">no streak yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold" title="current streak">
      <span aria-hidden>🔥</span>
      {days}
    </span>
  );
}
