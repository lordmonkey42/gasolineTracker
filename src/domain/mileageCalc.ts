import type { TripRecord, TripSummary, UserProfile, VehicleType } from '../types/models';

export function roundKm(km: number): number {
  if (!Number.isFinite(km) || km < 0) return 0;
  return Math.round(km * 10) / 10;
}

export function getRateForVehicle(profile: Pick<UserProfile, 'carRatePerKm' | 'scooterRatePerKm'>, vehicleType: VehicleType): number {
  const raw = vehicleType === 'scooter' ? profile.scooterRatePerKm : profile.carRatePerKm;
  return Number.isFinite(raw) && raw >= 0 ? raw : 0;
}

export function calculateTripAllowance(distanceKm: number, ratePerKm: number): number {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(ratePerKm)) return 0;
  if (distanceKm <= 0 || ratePerKm <= 0) return 0;
  return Math.round(distanceKm * ratePerKm);
}

export function summarizeTrips(
  trips: readonly TripRecord[],
  profile?: Pick<UserProfile, 'carRatePerKm' | 'scooterRatePerKm'>
): TripSummary {
  let totalTenthsKm = 0;
  let totalAllowance = 0;
  let screenshotCount = 0;

  for (const trip of trips) {
    const safeKm = roundKm(trip.distanceKm);
    totalTenthsKm += Math.round(safeKm * 10);
    const rate = profile ? getRateForVehicle(profile, trip.vehicleType) : trip.ratePerKm;
    totalAllowance += calculateTripAllowance(safeKm, rate);
    if (trip.screenshotDataUrl) {
      screenshotCount += 1;
    }
  }

  return {
    tripCount: trips.length,
    totalKm: totalTenthsKm / 10,
    totalAllowance,
    screenshotCount
  };
}
