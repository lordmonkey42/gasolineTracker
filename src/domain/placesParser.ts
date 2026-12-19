import type { SavedPlace } from '../types/models';

export interface ParsedPlace {
  label: string;
  address: string;
}

export function formatPlaceText(place: Pick<SavedPlace, 'label' | 'address'>): string {
  const addr = place.address.trim();
  const label = place.label.trim();
  return label ? `${addr}（${label}）` : addr;
}

export function parsePlaceText(rawText: string): ParsedPlace {
  const clean = (rawText || '').trim();
  if (!clean) {
    return { label: '', address: '' };
  }

  const fullWidthMatch = clean.match(/^(.*?)（([^（）]+)）$/);
  if (fullWidthMatch) {
    const address = fullWidthMatch[1].trim();
    const label = fullWidthMatch[2].trim();
    return {
      address: address || label,
      label: label || address.slice(0, 10)
    };
  }

  const halfWidthMatch = clean.match(/^(.*?)\(([^()]+)\)$/);
  if (halfWidthMatch) {
    const address = halfWidthMatch[1].trim();
    const label = halfWidthMatch[2].trim();
    return {
      address: address || label,
      label: label || address.slice(0, 10)
    };
  }

  return {
    address: clean,
    label: clean.length > 10 ? clean.slice(0, 10) : clean
  };
}

export function isDuplicatePlace(
  places: readonly Pick<SavedPlace, 'address' | 'label'>[],
  candidateAddress: string
): boolean {
  const norm = candidateAddress.trim().toLowerCase();
  if (!norm) return false;
  return places.some((p) => p.address.trim().toLowerCase() === norm);
}
