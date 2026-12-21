import type { SortDirection, TripFilterOptions, TripRecord, TripSortField } from '../types/models';

export function sortTripsDesc(trips: readonly TripRecord[]): TripRecord[] {
  return sortTrips(trips, 'departureTime', 'desc');
}

export function sortTripsAsc(trips: readonly TripRecord[]): TripRecord[] {
  return sortTrips(trips, 'departureTime', 'asc');
}

export function sortTrips(
  trips: readonly TripRecord[],
  sortBy: TripSortField = 'departureTime',
  sortDir: SortDirection = 'desc'
): TripRecord[] {
  const dir = sortDir === 'asc' ? 1 : -1;
  return [...trips].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case 'departureTime':
        cmp = `${a.date} ${a.departureTime}`.localeCompare(`${b.date} ${b.departureTime}`);
        break;
      case 'arrivalTime':
        cmp = `${a.date} ${a.arrivalTime}`.localeCompare(`${b.date} ${b.arrivalTime}`);
        break;
      case 'origin':
        cmp = a.origin.localeCompare(b.origin, 'zh-Hant');
        break;
      case 'destination':
        cmp = a.destination.localeCompare(b.destination, 'zh-Hant');
        break;
      case 'distanceKm':
        cmp = a.distanceKm - b.distanceKm;
        break;
      case 'vehicleType':
        cmp = a.vehicleType.localeCompare(b.vehicleType);
        break;
    }
    if (cmp !== 0) return cmp * dir;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function queryTrips(
  trips: readonly TripRecord[],
  options: TripFilterOptions
): TripRecord[] {
  const {
    monthKey,
    keyword = '',
    originFilter = '',
    destinationFilter = '',
    vehicleFilter = 'all',
    minKm = '',
    maxKm = '',
    timeFrom = '',
    timeTo = '',
    sortBy = 'departureTime',
    sortDir = 'desc'
  } = options;

  const q = keyword.trim().toLowerCase();
  const originQ = originFilter.trim().toLowerCase();
  const destQ = destinationFilter.trim().toLowerCase();
  const minVal = minKm !== '' && minKm !== undefined ? Number(minKm) : Number.NaN;
  const maxVal = maxKm !== '' && maxKm !== undefined ? Number(maxKm) : Number.NaN;

  const filtered = trips.filter((trip) => {
    const scopeMatch =
      !monthKey ||
      monthKey === 'all' ||
      (/^\d{4}$/.test(monthKey) ? trip.date.startsWith(`${monthKey}-`) : trip.monthKey === monthKey);
    if (!scopeMatch) return false;

    if (vehicleFilter !== 'all' && trip.vehicleType !== vehicleFilter) return false;

    if (originQ && !trip.origin.toLowerCase().includes(originQ)) return false;
    if (destQ && !trip.destination.toLowerCase().includes(destQ)) return false;

    if (Number.isFinite(minVal) && trip.distanceKm < minVal) return false;
    if (Number.isFinite(maxVal) && trip.distanceKm > maxVal) return false;

    if (timeFrom && trip.departureTime < timeFrom) return false;
    if (timeTo && trip.arrivalTime > timeTo) return false;

    if (q) {
      const haystack = [
        trip.date,
        trip.origin,
        ...(trip.waypoints ?? []),
        trip.destination,
        trip.clientName,
        trip.purpose,
        trip.routeSummary
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  return sortTrips(filtered, sortBy, sortDir);
}

export function filterTrips(
  trips: readonly TripRecord[],
  monthKey: string,
  keyword = ''
): TripRecord[] {
  return queryTrips(trips, { monthKey, keyword, sortBy: 'departureTime', sortDir: 'desc' });
}

export function getAvailableMonths(trips: readonly TripRecord[], currentMonth: string): string[] {
  const set = new Set<string>([currentMonth]);
  for (const trip of trips) {
    if (trip.monthKey) set.add(trip.monthKey);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getAvailableYears(trips: readonly TripRecord[], currentYear: string): string[] {
  const set = new Set<string>([currentYear]);
  for (const trip of trips) {
    if (trip.date && /^\d{4}/.test(trip.date)) {
      set.add(trip.date.slice(0, 4));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function formatPeriodLabel(periodScope: string): string {
  if (!periodScope || periodScope === 'all') return '全部累計紀錄';
  if (/^\d{4}$/.test(periodScope)) return `${periodScope} 年整年`;
  if (/^\d{4}-\d{2}$/.test(periodScope)) return periodScope.replace('-', ' 年 ') + ' 月';
  return periodScope;
}
