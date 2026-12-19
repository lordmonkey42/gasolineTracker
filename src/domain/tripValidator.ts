import type { TripFormInput } from '../types/models';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateTripInput(input: TripFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = '請選擇有效的日期';
  }

  if (!input.origin || !input.origin.trim()) {
    errors.origin = '請輸入出發地點';
  }

  if (!input.destination || !input.destination.trim()) {
    errors.destination = '請輸入抵達地點';
  }

  if (!input.departureTime || !/^\d{2}:\d{2}$/.test(input.departureTime)) {
    errors.departureTime = '請填寫出發時間';
  }

  if (!input.arrivalTime || !/^\d{2}:\d{2}$/.test(input.arrivalTime)) {
    errors.arrivalTime = '請填寫結束時間';
  }

  if (
    !errors.departureTime &&
    !errors.arrivalTime &&
    input.arrivalTime < input.departureTime
  ) {
    errors.arrivalTime = '結束時間不得早於出發時間';
  }

  const km = typeof input.distanceKm === 'number' ? input.distanceKm : Number(input.distanceKm);
  if (!Number.isFinite(km) || km <= 0) {
    errors.distanceKm = '請輸入大於 0 的里程數（km）';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}
