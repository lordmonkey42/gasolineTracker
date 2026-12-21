import ExcelJS from 'exceljs';
import type { TripRecord, UserProfile } from '../types/models';
import { calculateTripAllowance, getRateForVehicle, roundKm, summarizeTrips } from '../domain/mileageCalc';
import { parseDataUrl } from '../domain/imageUtils';
import { normalizeWaypoints } from '../domain/mapsUrl';
import { sortTripsAsc } from '../domain/tripFilter';

export interface ExportReportOptions {
  periodLabel: string;
  profile: UserProfile;
  trips: readonly TripRecord[];
}

export async function generateExcelBuffer(options: ExportReportOptions): Promise<Uint8Array> {
  const { periodLabel, profile, trips } = options;
  const sortedTrips = sortTripsAsc(trips);
  const summary = summarizeTrips(sortedTrips, profile);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = profile.employeeName || 'MileLog';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('交通里程明細', {
    views: [{ state: 'frozen', ySplit: 7 }]
  });

  // Set column widths
  sheet.columns = [
    { key: 'seq', width: 6 },
    { key: 'date', width: 13 },
    { key: 'time', width: 14 },
    { key: 'origin', width: 28 },
    { key: 'destination', width: 28 },
    { key: 'client', width: 20 },
    { key: 'purpose', width: 24 },
    { key: 'vehicle', width: 12 },
    { key: 'km', width: 12 },
    { key: 'allowance', width: 13 },
    { key: 'screenshot', width: 34 }
  ];

  // Title Row
  sheet.mergeCells('A1:K1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `業務外出交通里程申報表（${periodLabel}）`;
  titleCell.font = { name: 'Microsoft JhengHei', size: 15, bold: true, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(1).height = 28;

  // Profile & Summary Metadata Rows
  const nameWithId = profile.employeeId
    ? `${profile.employeeName || '未填寫'} (${profile.employeeId})`
    : profile.employeeName || '未填寫';

  sheet.getCell('A2').value = '填報人';
  sheet.mergeCells('B2:D2');
  sheet.getCell('B2').value = nameWithId;
  sheet.getCell('E2').value = '部門／職稱';
  sheet.mergeCells('F2:G2');
  sheet.getCell('F2').value = [profile.department, profile.jobTitle].filter(Boolean).join(' · ') || '—';
  sheet.getCell('H2').value = '申報車牌';
  sheet.mergeCells('I2:K2');
  sheet.getCell('I2').value = profile.licensePlate || '—';

  sheet.getCell('A3').value = '聯絡信箱';
  sheet.mergeCells('B3:D3');
  sheet.getCell('B3').value = profile.email || '—';
  sheet.getCell('E3').value = '補助費率';
  sheet.mergeCells('F3:G3');
  sheet.getCell('F3').value = `汽車 NT$ ${profile.carRatePerKm}/km · 機車 NT$ ${profile.scooterRatePerKm}/km`;
  sheet.getCell('H3').value = '總計摘要';
  sheet.mergeCells('I3:K3');
  sheet.getCell('I3').value = `共 ${summary.tripCount} 趟 · ${summary.totalKm.toFixed(1)} km · NT$ ${summary.totalAllowance.toLocaleString()}`;

  for (const rowNum of [2, 3]) {
    const r = sheet.getRow(rowNum);
    r.height = 20;
    r.eachCell((cell) => {
      cell.font = { name: 'Microsoft JhengHei', size: 10 };
      cell.alignment = { vertical: 'middle' };
    });
    for (const labelCol of ['A', 'E', 'H']) {
      const c = sheet.getCell(`${labelCol}${rowNum}`);
      c.font = { name: 'Microsoft JhengHei', size: 10, bold: true, color: { argb: 'FF334155' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    }
  }

  // Blank spacer row 4-6 -> keep clean header at row 5? Wait: frozen ySplit is 7, let's place header at row 5 and freeze 5!
  sheet.views = [{ state: 'frozen', ySplit: 5 }];
  sheet.getRow(4).height = 8;

  // Table Header Row (Row 5)
  const headers = [
    '序號',
    '日期',
    '起迄時間',
    '出發地點',
    '中途／結束地點',
    '拜訪客戶',
    '拜訪事由／路線',
    '交通工具',
    '里程 (km)',
    '補助 (NT$)',
    'Google 地圖路線截圖'
  ];
  const headerRow = sheet.getRow(5);
  headerRow.values = headers;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Microsoft JhengHei', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
  });

  // Data Rows starting at Row 6
  const startRow = 6;
  sortedTrips.forEach((trip, index) => {
    const rowNumber = startRow + index;
    const km = roundKm(trip.distanceKm);
    const rate = getRateForVehicle(profile, trip.vehicleType);
    const fee = calculateTripAllowance(km, rate);
    const vehicleLabel = trip.vehicleType === 'scooter' ? '機車' : '汽車';
    const waypoints = normalizeWaypoints(trip.waypoints);
    const destDisplay =
      waypoints.length > 0
        ? `途經：${waypoints.join(' → ')}\n終點：${trip.destination}`
        : trip.destination;
    const purposeAndRoute = [trip.purpose, trip.routeSummary ? `路線：${trip.routeSummary}` : '']
      .filter(Boolean)
      .join('\n');

    const row = sheet.getRow(rowNumber);
    row.values = [
      index + 1,
      trip.date,
      `${trip.departureTime} – ${trip.arrivalTime}`,
      trip.origin,
      destDisplay,
      trip.clientName || '—',
      purposeAndRoute || '—',
      vehicleLabel,
      km,
      fee,
      trip.screenshotDataUrl ? '' : '（未附截圖）'
    ];

    const parsedImg = trip.screenshotDataUrl ? parseDataUrl(trip.screenshotDataUrl) : null;
    row.height = parsedImg ? 98 : waypoints.length > 0 ? Math.max(42, 24 + waypoints.length * 14) : 28;

    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Microsoft JhengHei', size: 10 };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 1 || colNumber === 2 || colNumber === 3 || colNumber === 8 ? 'center' : colNumber === 9 || colNumber === 10 ? 'right' : 'left',
        wrapText: true
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });

    sheet.getCell(`I${rowNumber}`).numFmt = '0.0';
    sheet.getCell(`J${rowNumber}`).numFmt = '#,##0';

    if (parsedImg) {
      const imageId = workbook.addImage({
        base64: parsedImg.base64,
        extension: parsedImg.extension
      });
      sheet.addImage(imageId, {
        tl: { col: 10.15, row: rowNumber - 0.92 },
        ext: { width: 220, height: 120 }
      });
    }
  });

  // Summary Total Row
  const totalRowNum = startRow + sortedTrips.length;
  const totalRow = sheet.getRow(totalRowNum);
  totalRow.height = 24;
  sheet.mergeCells(`A${totalRowNum}:H${totalRowNum}`);
  sheet.getCell(`A${totalRowNum}`).value = `總計（共 ${summary.tripCount} 筆外出行程，附 ${summary.screenshotCount} 張地圖截圖）`;
  sheet.getCell(`A${totalRowNum}`).alignment = { horizontal: 'right', vertical: 'middle' };

  if (sortedTrips.length > 0) {
    const endRow = startRow + sortedTrips.length - 1;
    sheet.getCell(`I${totalRowNum}`).value = { formula: `SUM(I${startRow}:I${endRow})`, result: summary.totalKm };
    sheet.getCell(`J${totalRowNum}`).value = { formula: `SUM(J${startRow}:J${endRow})`, result: summary.totalAllowance };
  } else {
    sheet.getCell(`I${totalRowNum}`).value = 0;
    sheet.getCell(`J${totalRowNum}`).value = 0;
  }

  sheet.getCell(`I${totalRowNum}`).numFmt = '0.0';
  sheet.getCell(`J${totalRowNum}`).numFmt = '#,##0';
  sheet.getCell(`K${totalRowNum}`).value = '';

  totalRow.eachCell((cell) => {
    cell.font = { name: 'Microsoft JhengHei', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF64748B' } },
      bottom: { style: 'medium', color: { argb: 'FF64748B' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
