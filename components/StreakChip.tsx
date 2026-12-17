export function StreakChip({ days, unit = "day" }: { days: number; unit?: "day" | "week" }) {
  if (days <= 0) return <span className="hg-streak-empty">no streak yet</span>;
  const plural = days === 1 ? unit : `${unit}s`;
  return (
    <span
      className="hg-streak"
      title="current streak"
      aria-label={`current streak: ${days} ${plural}`}
    >
      <svg className="hg-flame" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12.3 2.2c-.6 2.5-2.1 3.6-3.4 5.3-1.5 1.9-2.4 3.9-2.2 6.1.3 3.5 3 6.1 6.4 6 3.2-.1 5.6-2.8 5.6-6 0-2-.8-3.4-1.9-4.8-.7 1-.6 2.1-1.6 2.7.5-2.6-.4-5-2-6.9-.4-.5-.8-1-.9-1.7z" />
        <path
          className="hg-flame-inner"
          d="M12.3 11c-.5 1-1.6 1.7-1.6 3.1 0 1.4 1.1 2.5 2.4 2.5 1.3 0 2.3-1.1 2.3-2.4 0-1.1-.6-1.8-1.3-2.6-.3.6-.3 1.3-1 1.6.2-.9-.3-1.6-1.2-2.2z"
        />
      </svg>
      <span className="hg-streak-num">{days}</span>
    </span>
  );
}
