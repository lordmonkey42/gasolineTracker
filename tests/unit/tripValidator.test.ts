import { describe, expect, it } from 'vitest';
import { validateTripInput } from '../../src/domain/tripValidator';
import type { TripFormInput } from '../../src/types/models';

function validInput(overrides: Partial<TripFormInput> = {}): TripFormInput {
  return {
    date: '2026-12-19',
    departureTime: '09:00',
    arrivalTime: '09:30',
    origin: '台北市信義區市府路1號',
    destination: '新北市板橋區縣民大道二段7號',
    distanceKm: '12.5',
    routeSummary: '市民大道高架',
    clientName: '宏遠科技',
    purpose: '合約簽署',
    vehicleType: 'car',
    ...overrides
  };
}

describe('tripValidator (UT-05, UT-06)', () => {
  it('UT-05: validates required origin, destination, date, and positive distanceKm', () => {
    expect(validateTripInput(validInput()).valid).toBe(true);

    const missing = validateTripInput(
      validInput({ date: '', origin: '   ', destination: '', distanceKm: '0' })
    );
    expect(missing.valid).toBe(false);
    expect(missing.errors.date).toBeTruthy();
    expect(missing.errors.origin).toBeTruthy();
    expect(missing.errors.destination).toBeTruthy();
    expect(missing.errors.distanceKm).toBeTruthy();

    const nanKm = validateTripInput(validInput({ distanceKm: 'abc' }));
    expect(nanKm.valid).toBe(false);
    expect(nanKm.errors.distanceKm).toBeTruthy();
  });

  it('UT-06: rejects arrivalTime earlier than departureTime and allows equal/later', () => {
    const inverted = validateTripInput(validInput({ departureTime: '14:00', arrivalTime: '13:30' }));
    expect(inverted.valid).toBe(false);
    expect(inverted.errors.arrivalTime).toContain('不得早於');

    const equalTime = validateTripInput(validInput({ departureTime: '14:00', arrivalTime: '14:00' }));
    expect(equalTime.valid).toBe(true);
  });
});
