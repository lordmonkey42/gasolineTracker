import type { TripRecord, UserProfile } from '../../src/types/models';

export const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export function makeTestProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'default',
    employeeName: '陳小明',
    employeeId: 'EMP-2048',
    department: '北區業務一部',
    jobTitle: '資深業務專員',
    email: 'alex.chen@company.com',
    licensePlate: 'ABC-1234',
    defaultVehicle: 'car',
    carRatePerKm: 6,
    scooterRatePerKm: 3,
    defaultOriginAddress: '台北市信義區市府路1號（台北總公司）',
    savedClients: ['宏遠科技股份有限公司'],
    savedPurposes: ['產品簡報', '報價洽談', '合約簽署'],
    savedRoutes: ['國道一號', '市民大道高架'],
    updatedAt: '2026-12-19T09:00:00.000Z',
    ...overrides
  };
}

export function makeTestTrip(overrides: Partial<TripRecord> = {}): TripRecord {
  return {
    tripId: 'trip_001',
    date: '2026-12-19',
    monthKey: '2026-12',
    departureTime: '09:15',
    arrivalTime: '09:45',
    origin: '台北市信義區市府路1號（台北總公司）',
    destination: '新北市板橋區縣民大道二段7號（宏遠科技）',
    googleMapsUrl:
      'https://www.google.com/maps/dir/?api=1&origin=%E5%8F%B0%E5%8C%97%E5%B8%82%E4%BF%A1%E7%BE%A9%E5%8D%80%E5%B8%82%E5%BA%9C%E8%B7%AF1%E8%99%9F&destination=%E6%96%B0%E5%8C%97%E5%B8%82%E6%9D%BF%E6%A9%8B%E5%8D%80%E7%B8%A3%E6%B0%91%E5%A4%A7%E9%81%93%E4%BA%8C%E6%AE%B57%E8%99%9F&travelmode=driving',
    distanceKm: 12.5,
    routeSummary: '市民大道高架',
    screenshotDataUrl: SAMPLE_PNG_DATA_URL,
    clientName: '宏遠科技股份有限公司',
    purpose: '合約簽署',
    vehicleType: 'car',
    ratePerKm: 6,
    createdAt: '2026-12-19T09:15:00.000Z',
    updatedAt: '2026-12-19T09:46:00.000Z',
    ...overrides
  };
}
