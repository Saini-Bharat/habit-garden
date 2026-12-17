import { yearGrid, monthLabelPositions } from "@/lib/date";

export function YearHeatmap({
  color,
  completedKeys,
  today,
}: {
  color?: string;
  completedKeys: string[];
  today: string;
}) {
  const done = new Set(completedKeys);
  const columns = yearGrid(today);
  const labels = monthLabelPositions(columns);
  const labelByColumn = new Map(labels.map((l) => [l.column, l.label]));

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex gap-[3px]">
        {columns.map((col, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            <span className="hg-year-month-label">{labelByColumn.get(i) ?? ""}</span>
            {col.map((key, row) => (
              <span
                key={row}
                className="hg-heat-cell h-3 w-3"
                title={key ?? undefined}
                style={{
                  background: key && done.has(key) ? (color ?? "var(--heat)") : "transparent",
                  visibility: key ? "visible" : "hidden",
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
