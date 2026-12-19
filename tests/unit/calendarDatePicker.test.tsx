import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  buildCalendarCells,
  formatDateYmd,
  getDaysInMonth,
  getTodayYmd,
  getWeekdayZh,
  isValidDateYmd,
  parseDateYmd,
  shiftMonth
} from '../../src/domain/dateUtils';
import { CalendarDatePicker } from '../../src/components/CalendarDatePicker';

afterEach(() => {
  cleanup();
});

describe('dateUtils & CalendarDatePicker', () => {
  it('validates, parses, formats dates, handles leap years and month shifting', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(isValidDateYmd('2024-02-29')).toBe(true);
    expect(isValidDateYmd('2026-02-29')).toBe(false);
    expect(isValidDateYmd('2026-13-01')).toBe(false);
    expect(isValidDateYmd('bad')).toBe(false);

    expect(parseDateYmd('2026-12-19')).toEqual({ year: 2026, month: 12, day: 19 });
    expect(parseDateYmd('invalid', new Date(2026, 5, 10))).toEqual({ year: 2026, month: 6, day: 10 });
    expect(formatDateYmd(2026, 2, 31)).toBe('2026-02-28');
    expect(getWeekdayZh(2026, 12, 19)).toBe('六');
    expect(getTodayYmd(new Date(2026, 0, 5))).toBe('2026-01-05');

    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });

    const dec2026Cells = buildCalendarCells(2026, 12);
    // Dec 1, 2026 is Tuesday (index 2) -> 2 leading nulls + 31 days = 33 cells
    expect(dec2026Cells.slice(0, 3)).toEqual([null, null, 1]);
    expect(dec2026Cells).toHaveLength(33);
  });

  it('allows picking date on Material calendar grid, switching year/month, and keyboard input', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<CalendarDatePicker id="test-date" label="日期 *" value="2026-12-19" onChange={onChange} />);

    // Open calendar modal
    await user.click(screen.getByLabelText('日期 *'));
    expect(screen.getByRole('dialog', { name: '選擇日期' })).toBeInTheDocument();

    // Navigate to previous month (2026-11), pick 15th, confirm
    await user.click(screen.getByLabelText('上個月'));
    await user.click(screen.getByLabelText('2026 年 11 月 15 日'));
    await user.click(screen.getByRole('button', { name: '確定' }));

    expect(onChange).toHaveBeenCalledWith('2026-11-15');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Reopen, switch year via Year Grid, then confirm
    await user.click(screen.getByLabelText('日期 *'));
    await user.click(screen.getByLabelText('切換選擇年份'));
    await user.click(screen.getByRole('button', { name: '2025 年' }));
    await user.click(screen.getByRole('button', { name: '確定' }));
    expect(onChange).toHaveBeenLastCalledWith('2025-12-19');

    // Reopen, toggle keyboard input mode, enter date directly
    await user.click(screen.getByLabelText('日期 *'));
    await user.click(screen.getByLabelText('切換為鍵盤輸入日期'));
    const kbInput = screen.getByLabelText('輸入日期');
    await user.clear(kbInput);
    await user.type(kbInput, '2026-08-08');
    await user.click(screen.getByRole('button', { name: '確定' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-08-08');
  });
});
