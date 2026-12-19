import type { TripRecord } from '../types/models';

export function sortTripsDesc(trips: readonly TripRecord[]): TripRecord[] {
  return [...trips].sort((a, b) => {
    const cmpDate = b.date.localeCompare(a.date);
    if (cmpDate !== 0) return cmpDate;
    const cmpTime = b.departureTime.localeCompare(a.departureTime);
    if (cmpTime !== 0) return cmpTime;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function sortTripsAsc(trips: readonly TripRecord[]): TripRecord[] {
  return [...trips].sort((a, b) => {
    const cmpDate = a.date.localeCompare(b.date);
    if (cmpDate !== 0) return cmpDate;
    const cmpTime = a.departureTime.localeCompare(b.departureTime);
    if (cmpTime !== 0) return cmpTime;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function filterTrips(
  trips: readonly TripRecord[],
  monthKey: string,
  keyword = ''
): TripRecord[] {
  const q = keyword.trim().toLowerCase();
  const filtered = trips.filter((trip) => {
    const monthMatch = !monthKey || monthKey === 'all' || trip.monthKey === monthKey;
    if (!monthMatch) return false;
    if (!q) return true;
    const haystack = [
      trip.date,
      trip.origin,
      trip.destination,
      trip.clientName,
      trip.purpose,
      trip.routeSummary
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  return sortTripsDesc(filtered);
}

export function getAvailableMonths(trips: readonly TripRecord[], currentMonth: string): string[] {
  const set = new Set<string>([currentMonth]);
  for (const trip of trips) {
    if (trip.monthKey) set.add(trip.monthKey);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}
