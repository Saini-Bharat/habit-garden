export function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toDayKeyTz(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return toDayKey(dt);
}

export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const da = Date.UTC(ay, am - 1, ad);
  const db = Date.UTC(by, bm - 1, bd);
  return Math.round((db - da) / 86_400_000);
}

export function weekday(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function monthGrid(year: number, month1to12: number): (string | null)[][] {
  const first = new Date(year, month1to12 - 1, 1);
  const daysInMonth = new Date(year, month1to12, 0).getDate();
  const lead = first.getDay(); // 0 = Sunday
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toDayKey(new Date(year, month1to12 - 1, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

export function yearGrid(todayKey: string): (string | null)[][] {
  const start = addDays(todayKey, -364);
  const firstSunday = addDays(start, -weekday(start));
  const lastSaturday = addDays(todayKey, 6 - weekday(todayKey));
  const totalDays = diffDays(firstSunday, lastSaturday) + 1;
  const weeks = totalDays / 7;
  const columns: (string | null)[][] = [];
  for (let w = 0; w < weeks; w++) {
    const column: (string | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const key = addDays(firstSunday, w * 7 + d);
      column.push(key < start || key > todayKey ? null : key);
    }
    columns.push(column);
  }
  return columns;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function monthLabelPositions(
  columns: (string | null)[][]
): { column: number; label: string }[] {
  const labels: { column: number; label: string }[] = [];
  let lastMonth: number | null = null;
  columns.forEach((col, i) => {
    const key = col.find((k) => k !== null);
    if (!key) return;
    const month = Number(key.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      labels.push({ column: i, label: MONTH_NAMES[month] });
      lastMonth = month;
    }
  });
  return labels;
}

export function weekKey(dayKey: string): string {
  return addDays(dayKey, -weekday(dayKey));
}
