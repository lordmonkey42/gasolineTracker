export type TimePeriod = 'AM' | 'PM';

export interface ParsedTime12 {
  hour12: number; // 1..12
  minute: number; // 0..59
  period: TimePeriod;
}

/**
 * Parses a 24-hour "HH:mm" string into 12-hour components + AM/PM.
 * Falls back to 09:00 AM if input is malformed.
 */
export function parseTime24(value: string): ParsedTime12 {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value || '').trim());
  if (!match) {
    return { hour12: 9, minute: 0, period: 'AM' };
  }
  const rawHour = Math.min(23, Math.max(0, Number(match[1])));
  const rawMinute = Math.min(59, Math.max(0, Number(match[2])));
  const period: TimePeriod = rawHour >= 12 ? 'PM' : 'AM';
  const mod = rawHour % 12;
  const hour12 = mod === 0 ? 12 : mod;
  return { hour12, minute: rawMinute, period };
}

/**
 * Converts 12-hour components + AM/PM back into a 24-hour "HH:mm" string.
 */
export function formatTime24(hour12: number, minute: number, period: TimePeriod): string {
  const safeHour12 = Math.min(12, Math.max(1, Math.round(hour12)));
  const safeMinute = Math.min(59, Math.max(0, Math.round(minute)));
  let hour24 = safeHour12 % 12;
  if (period === 'PM') {
    hour24 += 12;
  }
  return `${String(hour24).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
}

/**
 * Converts a clockwise angle from 12 o'clock (0..360 deg) to a 12-hour clock value (1..12).
 */
export function angleToHour12(clockwiseDegFromTop: number): number {
  const normalized = ((clockwiseDegFromTop % 360) + 360) % 360;
  const slot = Math.round(normalized / 30) % 12;
  return slot === 0 ? 12 : slot;
}

/**
 * Converts a clockwise angle from 12 o'clock (0..360 deg) to a minute value (0..59).
 */
export function angleToMinute(clockwiseDegFromTop: number): number {
  const normalized = ((clockwiseDegFromTop % 360) + 360) % 360;
  return Math.round(normalized / 6) % 60;
}

/**
 * Computes clockwise angle in degrees from 12 o'clock given offsets (dx, dy) from dial center.
 */
export function coordsToClockwiseDeg(dx: number, dy: number): number {
  const rad = Math.atan2(dy, dx);
  const deg = (rad * 180) / Math.PI + 90;
  return ((deg % 360) + 360) % 360;
}
