import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  angleToHour12,
  angleToMinute,
  coordsToClockwiseDeg,
  formatTime24,
  parseTime24
} from '../../src/domain/timeUtils';
import { ClockTimePicker } from '../../src/components/ClockTimePicker';

afterEach(() => {
  cleanup();
});

describe('timeUtils & ClockTimePicker', () => {
  it('converts between 24h strings and 12h AM/PM components accurately', () => {
    expect(parseTime24('00:05')).toEqual({ hour12: 12, minute: 5, period: 'AM' });
    expect(parseTime24('09:30')).toEqual({ hour12: 9, minute: 30, period: 'AM' });
    expect(parseTime24('12:00')).toEqual({ hour12: 12, minute: 0, period: 'PM' });
    expect(parseTime24('19:45')).toEqual({ hour12: 7, minute: 45, period: 'PM' });
    expect(parseTime24('invalid')).toEqual({ hour12: 9, minute: 0, period: 'AM' });

    expect(formatTime24(12, 0, 'AM')).toBe('00:00');
    expect(formatTime24(7, 5, 'AM')).toBe('07:05');
    expect(formatTime24(12, 15, 'PM')).toBe('12:15');
    expect(formatTime24(7, 30, 'PM')).toBe('19:30');
  });

  it('maps dial coordinates and angles to 12-hour clock slots and 60-minute ticks', () => {
    expect(coordsToClockwiseDeg(0, -100)).toBeCloseTo(0);
    expect(coordsToClockwiseDeg(100, 0)).toBeCloseTo(90);
    expect(coordsToClockwiseDeg(0, 100)).toBeCloseTo(180);
    expect(coordsToClockwiseDeg(-100, 0)).toBeCloseTo(270);

    expect(angleToHour12(0)).toBe(12);
    expect(angleToHour12(90)).toBe(3);
    expect(angleToHour12(210)).toBe(7);

    expect(angleToMinute(0)).toBe(0);
    expect(angleToMinute(90)).toBe(15);
    expect(angleToMinute(180)).toBe(30);
    expect(angleToMinute(354)).toBe(59);
  });

  it('allows selecting hour, minute, AM/PM on circular clock dial and via keyboard toggle', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<ClockTimePicker id="test-time" label="出發時間 *" value="09:00" onChange={onChange} />);

    // Open picker dialog
    await user.click(screen.getByLabelText('出發時間 *'));
    expect(screen.getByRole('dialog', { name: '選擇出發時間' })).toBeInTheDocument();

    // Select 7 o'clock -> auto-advances to minute dial, select 30 min + PM -> confirm = 19:30
    await user.click(screen.getByRole('button', { name: '7 時' }));
    await user.click(screen.getByRole('button', { name: '30 分' }));
    await user.click(screen.getByRole('button', { name: 'PM' }));
    await user.click(screen.getByRole('button', { name: '確定' }));

    expect(onChange).toHaveBeenCalledWith('19:30');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Reopen and use keyboard mode with 24h auto-conversion (14:25 -> 2:25 PM)
    await user.click(screen.getByLabelText('出發時間 *'));
    await user.click(screen.getByLabelText('切換為鍵盤輸入'));
    const hourInput = screen.getByLabelText('輸入小時');
    const minInput = screen.getByLabelText('輸入分鐘');
    await user.clear(hourInput);
    await user.type(hourInput, '14');
    await user.clear(minInput);
    await user.type(minInput, '25');
    await user.click(screen.getByRole('button', { name: '確定' }));

    expect(onChange).toHaveBeenLastCalledWith('14:25');
  });
});
