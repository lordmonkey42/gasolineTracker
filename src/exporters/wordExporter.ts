import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from 'docx';
import type { TripRecord, UserProfile } from '../types/models';
import { calculateTripAllowance, getRateForVehicle, roundKm, summarizeTrips } from '../domain/mileageCalc';
import { parseDataUrl } from '../domain/imageUtils';
import { normalizeWaypoints } from '../domain/mapsUrl';
import { sortTripsAsc } from '../domain/tripFilter';

export interface WordReportOptions {
  periodLabel: string;
  profile: UserProfile;
  trips: readonly TripRecord[];
}

const TABLE_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' }
};

function cellText(text: string, opts?: { bold?: boolean; color?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType] }): Paragraph {
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.LEFT,
    spacing: { before: 40, after: 40 },
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        color: opts?.color,
        size: 20,
        font: 'Microsoft JhengHei'
      })
    ]
  });
}

function makeKeyValueRow(label1: string, val1: string, label2: string, val2: string): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
        borders: TABLE_BORDER,
        children: [cellText(label1, { bold: true, color: '334155' })]
      }),
      new TableCell({
        width: { size: 32, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDER,
        children: [cellText(val1 || '—')]
      }),
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
        borders: TABLE_BORDER,
        children: [cellText(label2, { bold: true, color: '334155' })]
      }),
      new TableCell({
        width: { size: 32, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDER,
        children: [cellText(val2 || '—')]
      })
    ]
  });
}

function makeSpanRow(label: string, val: string): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
        borders: TABLE_BORDER,
        children: [cellText(label, { bold: true, color: '334155' })]
      }),
      new TableCell({
        columnSpan: 3,
        width: { size: 82, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDER,
        children: [cellText(val || '—')]
      })
    ]
  });
}

export async function generateWordBuffer(options: WordReportOptions): Promise<Uint8Array> {
  const { periodLabel, profile, trips } = options;
  const sortedTrips = sortTripsAsc(trips);
  const summary = summarizeTrips(sortedTrips, profile);

  const nameWithId = profile.employeeId
    ? `${profile.employeeName || '未填寫'}（${profile.employeeId}）`
    : profile.employeeName || '未填寫';

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `業務外出交通里程申報表（${periodLabel}）`,
          bold: true,
          size: 32,
          font: 'Microsoft JhengHei',
          color: '0F172A'
        })
      ]
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        makeKeyValueRow('填報人', nameWithId, '部門／職稱', [profile.department, profile.jobTitle].filter(Boolean).join(' · ') || '—'),
        makeKeyValueRow('申報車牌', profile.licensePlate || '—', '聯絡信箱', profile.email || '—'),
        makeKeyValueRow(
          '補助費率',
          `汽車 NT$ ${profile.carRatePerKm}/km · 機車 NT$ ${profile.scooterRatePerKm}/km`,
          '本月總計',
          `${summary.tripCount} 趟 · ${summary.totalKm.toFixed(1)} km · NT$ ${summary.totalAllowance.toLocaleString()}`
        )
      ]
    }),
    new Paragraph({
      spacing: { before: 240, after: 120 },
      children: [
        new TextRun({
          text: `外出行程明細與 Google 地圖路線憑證（共 ${summary.tripCount} 筆）`,
          bold: true,
          size: 24,
          font: 'Microsoft JhengHei',
          color: '1E293B'
        })
      ]
    })
  ];

  if (sortedTrips.length === 0) {
    children.push(cellText('本區間尚無外出行程紀錄。', { color: '64748B' }));
  }

  sortedTrips.forEach((trip, idx) => {
    const km = roundKm(trip.distanceKm);
    const rate = getRateForVehicle(profile, trip.vehicleType);
    const fee = calculateTripAllowance(km, rate);
    const vehicleLabel = trip.vehicleType === 'scooter' ? `機車 (NT$ ${rate}/km)` : `汽車 (NT$ ${rate}/km)`;

    children.push(
      new Paragraph({
        spacing: { before: 200, after: 80 },
        children: [
          new TextRun({
            text: `紀錄 #${idx + 1} · ${trip.date}（${trip.departureTime} – ${trip.arrivalTime}）  |  ${km.toFixed(1)} km · 補助 NT$ ${fee.toLocaleString()}`,
            bold: true,
            size: 22,
            font: 'Microsoft JhengHei',
            color: '0F172A'
          })
        ]
      })
    );

    const waypoints = normalizeWaypoints(trip.waypoints);
    const detailRows: TableRow[] = [
      makeKeyValueRow('出發地點', trip.origin, '結束地點', trip.destination)
    ];
    if (waypoints.length > 0) {
      detailRows.push(
        makeSpanRow('中途停靠點', `${waypoints.join(' → ')}（共 ${waypoints.length} 個中途點）`)
      );
    }
    detailRows.push(
      makeKeyValueRow('拜訪客戶', trip.clientName || '—', '交通工具', vehicleLabel),
      makeKeyValueRow('拜訪事由', trip.purpose || '—', '行駛路線', trip.routeSummary || 'Google 導航路線')
    );

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: detailRows
      })
    );

    const parsedImg = trip.screenshotDataUrl ? parseDataUrl(trip.screenshotDataUrl) : null;
    if (parsedImg) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 100, after: 160 },
          children: [
            new ImageRun({
              type: parsedImg.extension === 'png' ? 'png' : 'jpg',
              data: parsedImg.bytes,
              transformation: {
                width: 500,
                height: 270
              }
            })
          ]
        })
      );
    } else {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 140 },
          children: [
            new TextRun({
              text: '（此筆行程尚未附加 Google 地圖路線截圖）',
              italics: true,
              size: 18,
              color: '64748B',
              font: 'Microsoft JhengHei'
            })
          ]
        })
      );
    }
  });

  const doc = new Document({
    creator: profile.employeeName || 'MileLog',
    title: `業務外出交通里程申報表（${periodLabel}）`,
    sections: [{ children }]
  });

  const arrayBuffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(arrayBuffer);
}
