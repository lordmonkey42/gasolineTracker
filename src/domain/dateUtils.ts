export interface ParsedDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function isValidDateYmd(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value || '').trim());
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return false;
  return day >= 1 && day <= getDaysInMonth(year, month);
}

export function parseDateYmd(value: string, fallback: Date = new Date()): ParsedDate {
  if (isValidDateYmd(value)) {
    const [y, m, d] = value.trim().split('-').map(Number);
    return { year: y, month: m, day: d };
  }
  return {
    year: fallback.getFullYear(),
    month: fallback.getMonth() + 1,
    day: fallback.getDate()
  };
}

export function formatDateYmd(year: number, month: number, day: number): string {
  const maxDay = getDaysInMonth(year, month);
  const safeDay = Math.min(maxDay, Math.max(1, Math.round(day)));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function getWeekdayZh(year: number, month: number, day: number): string {
  const idx = new Date(year, month - 1, day).getDay();
  return WEEKDAYS_ZH[idx] ?? '日';
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export function buildCalendarCells(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const daysCount = getDaysInMonth(year, month);
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysCount; d++) {
    cells.push(d);
  }
  return cells;
}

export function getTodayYmd(now: Date = new Date()): string {
  return formatDateYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
