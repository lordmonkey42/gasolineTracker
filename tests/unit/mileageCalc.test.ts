import { describe, expect, it } from 'vitest';
import { calculateTripAllowance, getRateForVehicle, roundKm, summarizeTrips } from '../../src/domain/mileageCalc';
import { makeTestProfile, makeTestTrip } from '../helpers/samplePng';

describe('mileageCalc (UT-01, UT-02)', () => {
  it('UT-01: calculates car and scooter allowance with integer rounding and handles edge cases', () => {
    expect(calculateTripAllowance(12.5, 6)).toBe(75);
    expect(calculateTripAllowance(8.4, 3)).toBe(25);
    expect(calculateTripAllowance(0, 6)).toBe(0);
    expect(calculateTripAllowance(-5, 6)).toBe(0);
    expect(calculateTripAllowance(10, -2)).toBe(0);
    expect(calculateTripAllowance(Number.NaN, 6)).toBe(0);

    expect(roundKm(12.34)).toBe(12.3);
    expect(roundKm(12.36)).toBe(12.4);
    expect(roundKm(-1)).toBe(0);

    const profile = makeTestProfile({ carRatePerKm: 7, scooterRatePerKm: 3.5 });
    expect(getRateForVehicle(profile, 'car')).toBe(7);
    expect(getRateForVehicle(profile, 'scooter')).toBe(3.5);
  });

  it('UT-02: summarizes empty and multi-trip arrays without floating-point drift', () => {
    expect(summarizeTrips([])).toEqual({
      tripCount: 0,
      totalKm: 0,
      totalAllowance: 0,
      screenshotCount: 0
    });

    const profile = makeTestProfile({ carRatePerKm: 6, scooterRatePerKm: 3 });
    const trips = [
      makeTestTrip({ tripId: 'a', distanceKm: 0.1, vehicleType: 'car' }),
      makeTestTrip({ tripId: 'b', distanceKm: 0.2, vehicleType: 'car', screenshotDataUrl: null }),
      makeTestTrip({ tripId: 'c', distanceKm: 8.4, vehicleType: 'scooter' })
    ];

    const summary = summarizeTrips(trips, profile);
    expect(summary.tripCount).toBe(3);
    expect(summary.totalKm).toBe(8.7); // exact 0.1 + 0.2 + 8.4 without 8.700000000000001
    expect(summary.totalAllowance).toBe(1 + 1 + 25);
    expect(summary.screenshotCount).toBe(2);
  });
});
