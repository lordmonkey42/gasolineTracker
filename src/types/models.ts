export type VehicleType = 'car' | 'scooter';

export type TripSortField =
  | 'departureTime'
  | 'arrivalTime'
  | 'origin'
  | 'destination'
  | 'distanceKm'
  | 'vehicleType';

export type SortDirection = 'asc' | 'desc';

export interface TripFilterOptions {
  monthKey: string;
  keyword?: string;
  originFilter?: string;
  destinationFilter?: string;
  vehicleFilter?: 'all' | VehicleType;
  minKm?: string | number;
  maxKm?: string | number;
  timeFrom?: string;
  timeTo?: string;
  sortBy?: TripSortField;
  sortDir?: SortDirection;
}

export interface UserProfile {
  id: 'default';
  employeeName: string;
  employeeId: string;
  department: string;
  jobTitle: string;
  email: string;
  licensePlate: string;
  defaultVehicle: VehicleType;
  carRatePerKm: number;
  scooterRatePerKm: number;
  defaultOriginAddress: string;
  savedClients: string[];
  savedPurposes: string[];
  savedRoutes: string[];
  updatedAt: string;
}

export interface SavedPlace {
  id: string;
  label: string;
  address: string;
  createdAt: string;
}

export interface TripRecord {
  tripId: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  departureTime: string; // HH:mm
  arrivalTime: string; // HH:mm
  origin: string;
  waypoints?: string[];
  destination: string;
  googleMapsUrl: string;
  distanceKm: number;
  routeSummary: string;
  screenshotDataUrl: string | null;
  clientName: string;
  purpose: string;
  vehicleType: VehicleType;
  ratePerKm: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExportLogEntry {
  id: string;
  timestamp: string;
  format: 'xlsx' | 'docx' | 'both' | 'json';
  filename: string;
  tripCount: number;
  totalKm: number;
  mode: 'overwrite' | 'download';
}

export interface BackupPayload {
  schemaVersion: '1.0';
  exportedAt: string;
  profile: UserProfile;
  savedPlaces: SavedPlace[];
  trips: TripRecord[];
}

export interface TripFormInput {
  date: string;
  departureTime: string;
  arrivalTime: string;
  origin: string;
  waypoints?: string[];
  destination: string;
  distanceKm: number | string;
  routeSummary: string;
  clientName: string;
  purpose: string;
  vehicleType: VehicleType;
}

export interface TripSummary {
  tripCount: number;
  totalKm: number;
  totalAllowance: number;
  screenshotCount: number;
}
