import ExcelJS from 'exceljs';
import NepaliDate from 'nepali-date-converter';
import { fileURLToPath } from 'node:url';
import TreatmentRecord from '../models/TreatmentRecord.js';

const nisanaLogoPath = fileURLToPath(new URL('../assets/report-logos/NisanaChap.png', import.meta.url));
const municipalityLogoPath = fileURLToPath(new URL('../assets/report-logos/PhidimMunicipality.jpg', import.meta.url));
const animalNames = {
  Goat: 'बाख्रा',
  Cow: 'गाई',
  Buffalo: 'भैंसी',
  Pig: 'बंगुर',
  Dog: 'कुकुर',
  Chicken: 'कुखुरा',
};
const nepaliDigits = (value) => String(value ?? '').replace(/[0-9]/g, (digit) => '०१२३४५६७८९'[Number(digit)]);
const formatBsDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return nepaliDigits(
    NepaliDate.fromAD(new Date(Number(values.year), Number(values.month) - 1, Number(values.day)))
      .format('YYYY/MM/DD', 'en')
  );
};

export const buildTreatmentReportFilter = (query, user, providerProfile) => {
  const filter = {};
  if (user.role === 'admin') {
    if (!providerProfile?._id) throw new Error('Provider profile not found.');
    filter.providerId = providerProfile._id;
  } else if (query.providerId) {
    filter.providerId = query.providerId;
  }

  if (query.wardNumber && Number.isInteger(Number(query.wardNumber))) {
    filter.farmerWard = Number(query.wardNumber);
  }
  if (query.animalType && Object.prototype.hasOwnProperty.call(animalNames, query.animalType)) {
    filter.animalType = query.animalType;
  }
  if (query.startDate || query.endDate) {
    filter.serviceDate = {};
    if (query.startDate) {
      const start = new Date(query.startDate);
      if (Number.isNaN(start.getTime())) throw new Error('Start date is invalid.');
      filter.serviceDate.$gte = start;
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      if (Number.isNaN(end.getTime())) throw new Error('End date is invalid.');
      end.setHours(23, 59, 59, 999);
      filter.serviceDate.$lte = end;
    }
  }
  return filter;
};

export const generateTreatmentReportData = async (query, user, providerProfile) => {
  const filter = buildTreatmentReportFilter(query, user, providerProfile);
  const records = await TreatmentRecord.find(filter).sort({ serviceDate: -1, createdAt: -1 }).lean();
  const animalStats = {};
  const problemStats = {};
  for (const record of records) {
    animalStats[record.animalType] = (animalStats[record.animalType] || 0) + 1;
    problemStats[record.problem] = (problemStats[record.problem] || 0) + 1;
  }
  return {
    reportTitle: 'पशु उपचार सेवा प्रतिवेदन',
    municipalityName: 'फिदिम नगरपालिका',
    generatedAt: new Date().toISOString(),
    periodLabel: query.startDate || query.endDate
      ? `${query.startDate || 'सुरु मिति'} देखि ${query.endDate || 'हालसम्म'}`
      : 'सबै अभिलेख',
    summary: { totalTreatments: records.length },
    animalStats: Object.entries(animalStats).map(([animalType, count]) => ({
      animalType,
      animalName: animalNames[animalType] || animalType,
      count,
    })),
    problemStats: Object.entries(problemStats).map(([problem, count]) => ({ problem, count })),
    records,
  };
};

export const exportTreatmentReportExcel = async (reportData, res) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'फिदिम नगरपालिका';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('पशु उपचार');
  sheet.columns = [
    { width: 8 }, { width: 10 }, { width: 22 }, { width: 25 }, { width: 16 },
    { width: 14 }, { width: 18 }, { width: 16 }, { width: 46 }, { width: 16 }, { width: 22 },
  ];
  sheet.mergeCells('B1:J1');
  sheet.mergeCells('B2:J2');
  sheet.mergeCells('B3:J3');
  sheet.getCell('B1').value = 'फिदिम नगरपालिका';
  sheet.getCell('B2').value = 'फिदिम नगरकार्यपालिकाको कार्यालय';
  sheet.getCell('B3').value = reportData.reportTitle;
  sheet.getRow(1).height = 25;
  sheet.getRow(2).height = 22;
  sheet.getRow(3).height = 24;
  for (const address of ['B1', 'B2', 'B3']) {
    sheet.getCell(address).alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getCell(address).font = { name: 'Noto Sans Devanagari', bold: true, size: address === 'B3' ? 14 : 12 };
  }
  sheet.mergeCells('B4:J4');
  sheet.getCell('B4').value = `अवधि: ${reportData.periodLabel}`;
  sheet.getCell('B4').alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getCell('B4').font = { name: 'Noto Sans Devanagari', size: 10 };
  const nisanaImage = workbook.addImage({ filename: nisanaLogoPath, extension: 'png' });
  const municipalityImage = workbook.addImage({ filename: municipalityLogoPath, extension: 'jpeg' });
  sheet.addImage(nisanaImage, { tl: { col: 0.1, row: 0.15 }, ext: { width: 54, height: 54 } });
  sheet.addImage(municipalityImage, { tl: { col: 9.9, row: 0.15 }, ext: { width: 54, height: 54 } });

  const headers = ['क्रं.स.', 'वडा', 'किसानको नाम', 'किसानको ठेगाना', 'सम्पर्क', 'पशु किसिम', 'पशुको विवरण', 'समस्या', 'उपचार', 'मिति', 'प्राविधिक'];
  const headerRow = sheet.addRow(headers);
  headerRow.height = 34;
  headerRow.font = { name: 'Noto Sans Devanagari', bold: true, size: 10 };
  headerRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  });
  for (const [index, record] of reportData.records.entries()) {
    const row = sheet.addRow([
      nepaliDigits(index + 1),
      nepaliDigits(record.farmerWard),
      record.farmerName,
      record.farmerAddress,
      nepaliDigits(record.farmerPhone),
      animalNames[record.animalType] || record.animalType,
      record.animalDetail,
      record.problem,
      record.treatment,
      formatBsDate(record.serviceDate),
      record.providerName,
    ]);
    row.height = 32;
    row.font = { name: 'Noto Sans Devanagari', size: 10 };
    row.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF475569' } },
        left: { style: 'thin', color: { argb: 'FF475569' } },
        bottom: { style: 'thin', color: { argb: 'FF475569' } },
        right: { style: 'thin', color: { argb: 'FF475569' } },
      };
    });
  }
  sheet.views = [{ state: 'frozen', ySplit: 5 }];
  sheet.pageSetup = {
    paperSize: 8,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.1, footer: 0.1 },
  };
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="phidim-treatment-report.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
};
