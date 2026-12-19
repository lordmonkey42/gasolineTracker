import type { VehicleType } from '../types/models';

export function stripPlaceLabel(text: string): string {
  return (text || '').replace(/（[^（）]*）\s*$/g, '').replace(/\([^()]*\)\s*$/g, '').trim();
}

export function buildGoogleMapsDirectionsUrl(
  origin: string,
  destination: string,
  vehicleType: VehicleType = 'car'
): string {
  const cleanOrigin = stripPlaceLabel(origin);
  const cleanDestination = stripPlaceLabel(destination);
  const travelmode = vehicleType === 'scooter' ? 'two_wheeler' : 'driving';

  const params = new URLSearchParams();
  params.set('api', '1');
  if (cleanOrigin) params.set('origin', cleanOrigin);
  if (cleanDestination) params.set('destination', cleanDestination);
  params.set('travelmode', travelmode);

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
