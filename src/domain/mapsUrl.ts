import type { VehicleType } from '../types/models';

export function stripPlaceLabel(text: string): string {
  return (text || '').replace(/（[^（）]*）\s*$/g, '').replace(/\([^()]*\)\s*$/g, '').trim();
}

export function normalizeWaypoints(waypoints?: readonly string[]): string[] {
  if (!Array.isArray(waypoints)) return [];
  return waypoints.map((w) => (typeof w === 'string' ? w.trim() : '')).filter(Boolean);
}

export function formatTripStops(
  origin: string,
  destination: string,
  waypoints?: readonly string[]
): string {
  const stops = [origin.trim(), ...normalizeWaypoints(waypoints), destination.trim()].filter(Boolean);
  return stops.join(' → ');
}

export function buildGoogleMapsDirectionsUrl(
  origin: string,
  destination: string,
  vehicleType: VehicleType = 'car',
  waypoints: readonly string[] = []
): string {
  const cleanOrigin = stripPlaceLabel(origin);
  const cleanDestination = stripPlaceLabel(destination);
  const cleanWaypoints = normalizeWaypoints(waypoints).map(stripPlaceLabel).filter(Boolean);
  const travelmode = vehicleType === 'scooter' ? 'two_wheeler' : 'driving';

  const params = new URLSearchParams();
  params.set('api', '1');
  if (cleanOrigin) params.set('origin', cleanOrigin);
  if (cleanDestination) params.set('destination', cleanDestination);
  if (cleanWaypoints.length > 0) params.set('waypoints', cleanWaypoints.join('|'));
  params.set('travelmode', travelmode);

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
