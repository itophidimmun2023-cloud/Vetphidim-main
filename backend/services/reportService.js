import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import NepaliDate from 'nepali-date-converter';
import { fileURLToPath } from 'node:url';
import AIService from '../models/AIService.js';
import Provider from '../models/Provider.js';
import SystemSetting from '../models/SystemSetting.js';
import { isValidObjectId } from '../middleware/validationMiddleware.js';

const devanagariFontPath = fileURLToPath(
  new URL('../node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff', import.meta.url)
);
const devanagariBoldFontPath = fileURLToPath(
  new URL('../node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-700-normal.woff', import.meta.url)
);
const nisanaLogoPath = fileURLToPath(new URL('../assets/report-logos/NisanaChap.png', import.meta.url));
const municipalityLogoPath = fileURLToPath(new URL('../assets/report-logos/PhidimMunicipality.jpg', import.meta.url));
const nepaliDigits = (value) => String(value ?? '').replace(/[0-9]/g, (digit) => '०१२३४५६७८९'[Number(digit)]);
const animalNames = { Cow: 'गाई', Buffalo: 'भैंसी', Goat: 'बाख्रा', Other: 'बंगुर' };
const semenNames = {
  Jersey: 'जर्सी',
  Holstein: 'होलस्टिन',
  'Holstein Friesian': 'होलस्टिन',
  Murrah: 'मुर्रा',
  Gir: 'गिर',
  Sahiwal: 'साहिवाल',
};
const animalOriginName = (value) => (value === 'Improved' ? 'उन्नत' : value === 'Local' ? 'स्थानीय' : '');

const getKathmanduDateParts = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    date: Number(values.day),
  };
};

const getBsDate = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const parts = getKathmanduDateParts(value);
  if (!parts) return null;
  try {
    return NepaliDate.fromAD(new Date(parts.year, parts.month - 1, parts.date));
  } catch {
    return null;
  }
};

const bsDateToUtc = (year, month, date) => {
  const ad = new NepaliDate(year, month, date).getAD();
  return new Date(Date.UTC(ad.year, ad.month, ad.date));
};

const getPeriodEnd = (year, month, date) =>
  new Date(bsDateToUtc(year, month, date).getTime() - 1);

const formatBsDate = (value) => getBsDate(value)?.format('YYYY/MM/DD', 'en') || '';

export const buildReportFilter = (query, now = new Date()) => {
  const filter = {};
  const { reportType, startDate, endDate, wardNumber, providerId, farmerId, animalType, status } = query;

  const currentBs = getBsDate(now);
  if (!currentBs) throw new Error('Current date is outside the configured BS calendar range.');
  const { year: bsYear, month: bsMonth, date: bsDay } = currentBs.getBS();
  let start = startDate ? new Date(startDate) : null;
  let end = endDate ? new Date(endDate) : null;
  let periodLabel;

  if (reportType === 'daily') {
    start = bsDateToUtc(bsYear, bsMonth, bsDay);
    end = getPeriodEnd(bsYear, bsMonth, bsDay + 1);
    periodLabel = `${currentBs.format('YYYY/MM/DD', 'en')} BS`;
  } else if (['monthly', 'ai-register', 'ward-summary'].includes(reportType) && !startDate && !endDate) {
    start = bsDateToUtc(bsYear, bsMonth, 1);
    const nextMonth = bsMonth === 11 ? { year: bsYear + 1, month: 0 } : { year: bsYear, month: bsMonth + 1 };
    end = getPeriodEnd(nextMonth.year, nextMonth.month, 1);
    periodLabel = `${currentBs.format('MMMM YYYY', 'en')} BS`;
  } else if (reportType === 'annual') {
    start = bsDateToUtc(bsYear, 0, 1);
    end = getPeriodEnd(bsYear + 1, 0, 1);
    periodLabel = `${bsYear} BS`;
  }

  if (start || end) {
    filter.serviceDate = {};
    if (start && !Number.isNaN(start.getTime())) {
      filter.serviceDate.$gte = start;
    }
    if (end && !Number.isNaN(end.getTime())) {
      const endOfDay = new Date(end);
      if (!reportType || reportType === 'custom') {
        endOfDay.setUTCHours(23, 59, 59, 999);
      }
      filter.serviceDate.$lte = endOfDay;
    }
    if (Object.keys(filter.serviceDate).length === 0) {
      delete filter.serviceDate;
    }
  }

  if (!periodLabel) {
    const bsStart = startDate ? formatBsDate(startDate) : '';
    const bsEnd = endDate ? formatBsDate(endDate) : '';
    periodLabel = bsStart && bsEnd
      ? `${bsStart} to ${bsEnd} BS`
      : bsStart
      ? `From ${bsStart} BS`
      : bsEnd
      ? `Up to ${bsEnd} BS`
      : 'All Records';
  }

  if (wardNumber && !Number.isNaN(Number(wardNumber))) {
    filter.farmerWard = Number(wardNumber);
  }
  if (providerId && isValidObjectId(providerId)) {
    filter.providerId = providerId;
  }
  if (farmerId && isValidObjectId(farmerId)) {
    filter.farmerId = farmerId;
  }
  if (animalType && ['Cow', 'Buffalo', 'Goat', 'Other'].includes(animalType)) {
    filter.animalType = animalType;
  }
  if (status && ['Completed', 'Follow-up Required'].includes(status)) {
    filter.status = status;
  }

  return {
    filter,
    periodLabel,
  };
};

export const generateReportData = async (query) => {
  const { filter, periodLabel } = buildReportFilter(query);
  const records = await AIService.find(filter).sort({ serviceDate: -1 }).lean();

  const uniqueFarmers = new Set(
    records.map((record) => record.farmerId?.toString() || `phone:${record.farmerPhone}`)
  );
  const totalRevenue = records.reduce((acc, r) => acc + (Number(r.serviceCharge) || 0), 0);

  const animalMap = {};
  const wardMap = {};
  const providerMap = {};

  for (const r of records) {
    animalMap[r.animalType] = (animalMap[r.animalType] || 0) + 1;
    const wardKey = `Ward ${r.farmerWard}`;
    wardMap[wardKey] = (wardMap[wardKey] || 0) + 1;
    providerMap[r.providerName] = (providerMap[r.providerName] || 0) + 1;
  }

  const animalStats = Object.entries(animalMap).map(([animalType, count]) => ({
    animalType: animalNames[animalType] || animalType,
    count,
  }));
  const wardStats = Object.entries(wardMap)
    .map(([ward, count]) => ({ ward, count }))
    .sort((a, b) => Number(a.ward.replace('Ward ', '')) - Number(b.ward.replace('Ward ', '')));
  const providerStats = Object.entries(providerMap)
    .map(([providerName, count]) => ({ providerName, count }))
    .sort((a, b) => b.count - a.count);

  const titleMap = {
    daily: 'दैनिक कृत्रिम गर्भाधान सेवा रिपोर्ट',
    monthly: 'मासिक कृत्रिम गर्भाधान सेवा रिपोर्ट',
    annual: 'वार्षिक कृत्रिम गर्भाधान सेवा रिपोर्ट',
    ward: 'वडा अनुसार कृत्रिम गर्भाधान सेवा रिपोर्ट',
    provider: 'प्राविधिक अनुसार कृत्रिम गर्भाधान सेवा रिपोर्ट',
    farmer: 'कृषक अनुसार कृत्रिम गर्भाधान सेवा रिपोर्ट',
    animal: 'पशु अनुसार कृत्रिम गर्भाधान सेवा रिपोर्ट',
    custom: 'मिति दायरा अनुसार कृत्रिम गर्भाधान सेवा रिपोर्ट',
    'ai-register': 'मासिक कृत्रिम गर्भाधान प्रगति रिपोर्टिङ',
    'ward-summary': 'कृत्रिम गर्भाधानको प्रगति विवरण',
  };

  const nepaliAnimalNames = { Cow: 'गाई', Buffalo: 'भैंसी', Goat: 'बाख्रा', Other: 'बंगुर' };
  const providerWardSummary = {};
  const pregnancySummary = { Positive: 0, Negative: 0 };
  for (const r of records) {
    if (!providerWardSummary[r.providerName]) providerWardSummary[r.providerName] = {};
    const wardKey = r.farmerWard;
    if (!providerWardSummary[r.providerName][wardKey]) {
      providerWardSummary[r.providerName][wardKey] = { Cow: 0, Buffalo: 0, Goat: 0, Other: 0, total: 0 };
    }
    providerWardSummary[r.providerName][wardKey][r.animalType] =
      (providerWardSummary[r.providerName][wardKey][r.animalType] || 0) + 1;
    providerWardSummary[r.providerName][wardKey].total += 1;
    if (r.pregnancyResult === 'Positive') pregnancySummary.Positive += 1;
    if (r.pregnancyResult === 'Negative') pregnancySummary.Negative += 1;
  }
  const providerWardRows = Object.entries(providerWardSummary).map(([providerName, wards]) => ({
    providerName,
    wards,
  }));
  const providerIds = [...new Set(records.map((record) => record.providerId?.toString()).filter(Boolean))];
  const providerProfiles = await Provider.find({
    $or: [
      { isActive: true },
      ...(providerIds.length ? [{ _id: { $in: providerIds } }] : []),
    ],
  })
    .select('fullName permanentAddress serviceAreaName licenseNumber')
    .lean();
  const providerProfileMap = new Map(providerProfiles.map((provider) => [provider._id.toString(), provider]));
  const semenKeys = ['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'];
  const providerProgressMap = new Map();
  const createProviderProgressRow = (provider, providerName) => ({
    providerName: providerName || provider.fullName,
    providerAddress: provider.permanentAddress || provider.serviceAreaName || '',
    providerLicenseNumber: provider.licenseNumber || '',
    animals: {
      Cow: { Local: 0, Improved: 0, total: 0 },
      Buffalo: { Local: 0, Improved: 0, total: 0 },
      Goat: { Local: 0, Improved: 0, total: 0 },
      Other: { Local: 0, Improved: 0, total: 0 },
    },
    semen: Object.fromEntries(semenKeys.map((semen) => [semen, 0])),
    total: 0,
  });
  for (const provider of providerProfiles) {
    providerProgressMap.set(provider._id.toString(), createProviderProgressRow(provider));
  }
  for (const record of records) {
    const key = record.providerId?.toString() || record.providerName;
    if (!providerProgressMap.has(key)) {
      const profile = providerProfileMap.get(key);
      providerProgressMap.set(key, createProviderProgressRow(profile || {}, record.providerName));
    }
    const row = providerProgressMap.get(key);
    const animal = row.animals[record.animalType];
    if (animal) {
      if (record.animalOrigin === 'Local' || record.animalOrigin === 'Improved') {
        animal[record.animalOrigin] += 1;
      }
      animal.total += 1;
    }
    const semenValue = String(record.semenBreed || '').toLowerCase();
    const isBoerGoat = record.animalType === 'Goat' &&
      /boer|बोयर/i.test(String(record.animalBreed || ''));
    const semenKey = isBoerGoat
      ? 'Boer'
      : semenKeys.slice(0, -1).find((semen) => semenValue.includes(semen.toLowerCase()));
    if (semenKey) row.semen[semenKey] += 1;
    row.total += 1;
  }
  const providerProgressRows = [...providerProgressMap.values()].filter((row) => row.total > 0);
  const reportSettings = await SystemSetting.findOne({ key: 'global' })
    .select('reportCertifierName reportCertifierPosition')
    .lean();

  return {
    reportType: query.reportType || 'custom',
    municipalityName: 'Phidim Municipality, Panchthar, Koshi Province, Nepal',
    municipalityNameNepali: 'फिदिम नगरपालिका',
    districtNameNepali: 'पांचथर',
    provinceNameNepali: 'कोशी प्रदेश',
    reportTitle: titleMap[query.reportType] || 'कृत्रिम गर्भाधान सेवा प्रतिवेदन',
    generatedAt: new Date().toISOString(),
    periodLabel,
    reportCertifierName: reportSettings?.reportCertifierName || '',
    reportCertifierPosition: reportSettings?.reportCertifierPosition || '',
    summary: {
      totalServices: records.length,
      totalFarmersServed: uniqueFarmers.size,
      totalRevenue,
    },
    animalStats,
    wardStats,
    providerStats,
    nepaliAnimalNames,
    providerWardRows,
    providerProgressRows,
    pregnancySummary,
    records,
  };
};

const officeReportTitles = {
  'ai-register': 'मासिक कृत्रिम गर्भाधान प्रगति रिपोर्टिङ',
  'ward-summary': 'कृत्रिम गर्भाधानको प्रगति विवरण',
};

const getOfficePeriodLabel = (label) => {
  const months = {
    January: 'पुस',
    February: 'माघ',
    March: 'फागुन',
    April: 'चैत',
    May: 'बैशाख',
    June: 'जेठ',
    July: 'असार',
    August: 'साउन',
    September: 'भदौ',
    October: 'असोज',
    November: 'कार्तिक',
    December: 'मंसिर',
    Baisakh: 'बैशाख',
    Jestha: 'जेठ',
    Ashadh: 'असार',
    Shrawan: 'साउन',
    Bhadra: 'भदौ',
    Ashwin: 'असोज',
    Kartik: 'कार्तिक',
    Mangsir: 'मंसिर',
    Poush: 'पुष',
    Magh: 'माघ',
    Falgun: 'फागुन',
    Chaitra: 'चैत',
  };
  return String(label || 'All Records')
    .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December|Baisakh|Jestha|Ashadh|Shrawan|Bhadra|Ashwin|Kartik|Mangsir|Poush|Magh|Falgun|Chaitra)\b/g, (month) => months[month])
    .replace(/\bAll Records\b/, 'सबै अभिलेख')
    .replace(/\bFrom\b/g, 'देखि')
    .replace(/\bUp to\b/g, 'सम्म')
    .replace(/\bto\b/g, 'देखि')
    .replace(/\bBS\b/g, 'वि.सं.')
    .replace(/[0-9]/g, (digit) => '०१२३४५६७८९'[Number(digit)]);
};

const getRegisterExcelRow = (record, index) => [
  nepaliDigits(index + 1),
  record.farmerName || '-',
  nepaliDigits(record.farmerWard || '-'),
  record.farmerAddress || '-',
  animalNames[record.animalType] || animalNames.Other,
  record.animalBreed || '-',
  record.animalColor || '-',
  record.animalTagNumber || '-',
  record.animalAgeLactation || '-',
  animalOriginName(record.animalOrigin) || '-',
  record.semenBatchNumber || '-',
  semenNames[record.semenBreed] || record.semenBreed || '-',
  nepaliDigits(formatBsDate(record.serviceDate) || '-'),
  nepaliDigits(record.farmerPhone || '-'),
  nepaliDigits(record.attemptCount || 1),
  nepaliDigits(formatBsDate(record.pregnancyCheckDate) || '-'),
  record.pregnancyResult === 'Positive' ? '+' : record.pregnancyResult === 'Negative' ? '-' : '-',
  record.remarks || '-',
];

const getProviderProgressTotals = (rows) => rows.reduce(
  (totals, row) => {
    for (const animal of ['Cow', 'Buffalo', 'Goat', 'Other']) {
      for (const origin of ['Local', 'Improved', 'total']) {
        totals.animals[animal][origin] += Number(row.animals?.[animal]?.[origin]) || 0;
      }
    }
    for (const semen of ['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer']) {
      totals.semen[semen] += Number(row.semen?.[semen]) || 0;
    }
    totals.total += Number(row.total) || 0;
    return totals;
  },
  {
    animals: {
      Cow: { Local: 0, Improved: 0, total: 0 },
      Buffalo: { Local: 0, Improved: 0, total: 0 },
      Goat: { Local: 0, Improved: 0, total: 0 },
      Other: { Local: 0, Improved: 0, total: 0 },
    },
    semen: { Jersey: 0, Holstein: 0, Murrah: 0, Gir: 0, Sahiwal: 0, Boer: 0 },
    total: 0,
  }
);

const getProviderProgressExcelRow = (row, index) => [
  nepaliDigits(index + 1),
  row.providerName || '-',
  row.providerAddress || '-',
  row.providerLicenseNumber || '-',
  ...['Cow', 'Buffalo', 'Goat', 'Other'].flatMap((animal) => [
    nepaliDigits(row.animals?.[animal]?.Local || 0),
    nepaliDigits(row.animals?.[animal]?.Improved || 0),
    nepaliDigits(row.animals?.[animal]?.total || 0),
  ]),
  ...['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((semen) =>
    nepaliDigits(row.semen?.[semen] || 0)
  ),
  nepaliDigits(row.total || 0),
];

const addOfficeExcelSignature = (sheet, startRow, columnCount, signerName, signerPosition) => {
  const midpoint = Math.ceil(columnCount / 2);
  sheet.mergeCells(startRow, 2, startRow, midpoint - 1);
  sheet.mergeCells(startRow, midpoint + 2, startRow, columnCount - 1);
  sheet.getCell(startRow, 2).value = 'तयार गर्ने';
  sheet.getCell(startRow, midpoint + 2).value = 'प्रमाणित गर्ने';
  sheet.getCell(startRow, 2).alignment = { horizontal: 'center' };
  sheet.getCell(startRow, midpoint + 2).alignment = { horizontal: 'center' };
  sheet.mergeCells(startRow + 1, 2, startRow + 1, midpoint - 1);
  sheet.mergeCells(startRow + 1, midpoint + 2, startRow + 1, columnCount - 1);
  sheet.getCell(startRow + 1, 2).value = 'नाम: ____________________';
  sheet.getCell(startRow + 1, midpoint + 2).value = `नाम: ${signerName || '____________________'}`;
  sheet.mergeCells(startRow + 2, 2, startRow + 2, midpoint - 1);
  sheet.mergeCells(startRow + 2, midpoint + 2, startRow + 2, columnCount - 1);
  sheet.getCell(startRow + 2, 2).value = 'पद: ____________________';
  sheet.getCell(startRow + 2, midpoint + 2).value = `पद: ${signerPosition || '____________________'}`;
  sheet.getCell(startRow + 1, 2).alignment = { horizontal: 'center' };
  sheet.getCell(startRow + 1, midpoint + 2).alignment = { horizontal: 'center' };
  sheet.getCell(startRow + 2, 2).alignment = { horizontal: 'center' };
  sheet.getCell(startRow + 2, midpoint + 2).alignment = { horizontal: 'center' };
};

const styleOfficeExcelSheet = (sheet, columnCount, lastRow, frozenRows) => {
  for (let rowNumber = 1; rowNumber <= lastRow; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { ...(cell.font || {}), name: 'Noto Sans Devanagari', size: 11 };
      cell.alignment = { ...(cell.alignment || {}), vertical: 'middle', wrapText: true };
    });
  }
  for (let column = 1; column <= columnCount; column += 1) {
    sheet.getColumn(column).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }
  for (const rowNumber of [1, 2, 3, 4, 5, 6, 7]) {
    if (sheet.getRow(rowNumber).number <= lastRow) {
      sheet.getRow(rowNumber).font = {
        name: 'Noto Sans Devanagari',
        bold: true,
        size: rowNumber === 4 ? 16 : rowNumber < 4 ? 14 : 11,
      };
    }
  }
  sheet.views = [{ state: 'frozen', ySplit: frozenRows }];
  sheet.pageSetup = {
    paperSize: 8,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.2, right: 0.2, top: 0.3, bottom: 0.3, header: 0.1, footer: 0.1 },
  };
};

const addOfficeExcelSheet = (workbook, reportData) => {
  const isRegister = reportData.reportType === 'ai-register';
  const sheet = workbook.addWorksheet(isRegister ? 'मासिक प्रगति' : 'प्राविधिक प्रगति');
  const title = officeReportTitles[reportData.reportType];
  const period = getOfficePeriodLabel(reportData.periodLabel);
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  if (isRegister) {
    const widths = [8, 22, 9, 24, 12, 16, 11, 14, 17, 12, 12, 16, 16, 16, 8, 16, 12, 22];
    sheet.columns = widths.map((width) => ({ width }));
    sheet.mergeCells('A1:R1');
    sheet.mergeCells('A2:R2');
    sheet.mergeCells('A3:R3');
    sheet.mergeCells('A4:R4');
    sheet.getCell('A1').value = 'फिदिम नगरपालिका';
    sheet.getCell('A2').value = 'फिदिम नगरकार्यपालिकाको कार्यालय';
    sheet.getCell('A3').value = 'पशुपन्छी तथा मत्स्य विकास शाखा, फिदिम, पाँचथर, कोशी प्रदेश';
    sheet.getCell('A4').value = title;
    sheet.mergeCells('A5:R5');
    sheet.getCell('A5').value = `अवधि: ${period}`;
    sheet.mergeCells('A6:A7');
    sheet.mergeCells('B6:B7');
    sheet.mergeCells('C6:C7');
    sheet.mergeCells('D6:D7');
    sheet.mergeCells('E6:I6');
    sheet.mergeCells('J6:J7');
    sheet.mergeCells('K6:L6');
    sheet.mergeCells('M6:M7');
    sheet.mergeCells('N6:N7');
    sheet.mergeCells('O6:O7');
    sheet.mergeCells('P6:Q6');
    sheet.mergeCells('R6:R7');
    ['क्रं.स.', 'कृषकको नाम', 'वडा नं.', 'ठाउँको नाम', 'पशु विवरण', 'स्थानीय/उन्नत', 'प्रयोग गरिएको सिमेन', 'कृ.ग. मिति', 'सम्पर्क नं.', 'पटक', 'गर्भ परीक्षण', 'कैफियत']
      .forEach((label, index) => {
        const col = [1, 2, 3, 4, 5, 10, 11, 13, 14, 15, 16, 18][index];
        sheet.getCell(6, col).value = label;
      });
    ['किसिम', 'जात', 'रंग', 'नाम/संकेत नं.', 'वेत/उमेर/वर्ष', 'सिमेन नं.', 'सिमेन जात', 'मिति', '+/-']
      .forEach((label, index) => {
        const col = [5, 6, 7, 8, 9, 11, 12, 16, 17][index];
        sheet.getCell(7, col).value = label;
      });
    for (let col = 1; col <= 18; col += 1) {
      sheet.getCell(6, col).fill = headerFill;
      sheet.getCell(7, col).fill = headerFill;
    }
    const records = reportData.records || [];
    if (records.length) {
      records.forEach((record, index) => sheet.addRow(getRegisterExcelRow(record, index)));
    } else {
      sheet.mergeCells('A8:R8');
      sheet.getCell('A8').value = 'यस अवधिमा कुनै सेवा अभिलेख भेटिएन।';
    }
    const totalRow = sheet.lastRow.number + 1;
    sheet.mergeCells(totalRow, 1, totalRow, 17);
    sheet.getCell(totalRow, 1).value = 'जम्मा सेवा संख्या';
    sheet.getCell(totalRow, 18).value = nepaliDigits(records.length);
    sheet.getRow(totalRow).font = { bold: true, name: 'Noto Sans Devanagari' };
    addOfficeExcelSignature(sheet, totalRow + 2, 18, reportData.reportCertifierName, reportData.reportCertifierPosition);
    styleOfficeExcelSheet(sheet, 18, sheet.lastRow.number, 7);
  } else {
    const widths = [8, 9, 22, 24, ...Array(12).fill(9), ...Array(6).fill(10), 12];
    sheet.columns = widths.map((width) => ({ width }));
    sheet.mergeCells('A1:W1');
    sheet.mergeCells('A2:W2');
    sheet.mergeCells('A3:W3');
    sheet.mergeCells('A4:W4');
    sheet.mergeCells('A5:W5');
    sheet.getCell('A1').value = 'फिदिम नगरपालिका';
    sheet.getCell('A2').value = 'फिदिम नगरकार्यपालिकाको कार्यालय';
    sheet.getCell('A3').value = 'पशुपन्छी तथा मत्स्य विकास शाखा, फिदिम, पाँचथर, कोशी प्रदेश';
    sheet.getCell('A4').value = title;
    sheet.getCell('A5').value = `अवधि: ${period}`;
    for (const col of ['A', 'B', 'C', 'D', 'W']) sheet.mergeCells(`${col}6:${col}8`);
    sheet.mergeCells('E6:P6');
    sheet.mergeCells('Q6:V6');
    for (const [range, label] of [
      ['A6', 'क्रं.स.'], ['B6', 'कृत्रिम गर्भाधान गर्ने प्राविधिकको नाम'], ['C6', 'ठेगाना'], ['D6', 'इजाजतपत्र नम्बर'],
      ['E6', 'कृत्रिम गर्भाधान संख्या'], ['Q6', 'प्रयोग गरिएको सिमेन'], ['W6', 'कुल जम्मा'],
    ]) sheet.getCell(range).value = label;
    for (const [range, label] of [
      ['E7:G7', 'गाई'], ['H7:J7', 'भैंसी'], ['K7:M7', 'बाख्रा'], ['N7:P7', 'बंगुर'],
    ]) {
      sheet.mergeCells(range);
      sheet.getCell(range.split(':')[0]).value = label;
    }
    const semenLabels = ['जर्सी', 'होलस्टिन', 'मुर्रा', 'गिर', 'साहिवाल', 'बोयर'];
    semenLabels.forEach((label, index) => {
      sheet.mergeCells(7, 17 + index, 8, 17 + index);
      sheet.getCell(7, 17 + index).value = label;
    });
    for (let col = 5; col <= 16; col += 1) {
      sheet.getCell(8, col).value = ['स्थानीय', 'उन्नत', 'जम्मा'][(col - 5) % 3];
    }
    for (let row = 6; row <= 8; row += 1) {
      for (let col = 1; col <= 23; col += 1) sheet.getCell(row, col).fill = headerFill;
    }
    const providerRows = reportData.providerProgressRows || [];
    if (providerRows.length) {
      providerRows.forEach((row, index) => sheet.addRow(getProviderProgressExcelRow(row, index)));
    } else {
      sheet.mergeCells('A9:W9');
      sheet.getCell('A9').value = 'यस अवधिमा कुनै कृत्रिम गर्भाधान सेवा अभिलेख भेटिएन।';
    }
    const totals = getProviderProgressTotals(providerRows);
    const totalRow = sheet.lastRow.number + 1;
    sheet.mergeCells(totalRow, 1, totalRow, 4);
    sheet.getCell(totalRow, 1).value = 'जम्मा';
    sheet.getCell(totalRow, 2).value = '';
    const totalValues = [
      ...['Cow', 'Buffalo', 'Goat', 'Other'].flatMap((animal) => [
        totals.animals[animal].Local,
        totals.animals[animal].Improved,
        totals.animals[animal].total,
      ]),
      ...['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((semen) => totals.semen[semen]),
      totals.total,
    ];
    totalValues.forEach((value, index) => { sheet.getCell(totalRow, 5 + index).value = nepaliDigits(value); });
    sheet.getRow(totalRow).font = { bold: true, name: 'Noto Sans Devanagari' };
    addOfficeExcelSignature(sheet, totalRow + 2, 23, reportData.reportCertifierName, reportData.reportCertifierPosition);
    styleOfficeExcelSheet(sheet, 23, sheet.lastRow.number, 8);
  }
  sheet.eachRow((row) => {
    row.eachCell((cell) => {
      if (cell.row >= 6 && cell.row <= (isRegister ? 7 : 8)) {
        cell.font = { name: 'Noto Sans Devanagari', bold: true, size: 10 };
      }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF475569' } },
        left: { style: 'thin', color: { argb: 'FF475569' } },
        bottom: { style: 'thin', color: { argb: 'FF475569' } },
        right: { style: 'thin', color: { argb: 'FF475569' } },
      };
    });
  });
  return sheet;
};

const drawPdfCell = (doc, text, x, y, width, height, options = {}) => {
  doc.rect(x, y, width, height).strokeColor('#475569').lineWidth(0.35).stroke();
  doc.font(options.bold ? 'NepaliBold' : 'Nepali').fontSize(options.fontSize || 8.5).fillColor('#111827');
  doc.text(String(text ?? ''), x + 3, y + 2, {
    width: Math.max(1, width - 6),
    height: Math.max(1, height - 4),
    align: options.align || 'center',
    lineGap: 0,
  });
};

const addOfficePdfHeading = (doc, reportData) => {
  const logoWidth = 52;
  const headingX = 82;
  const headingWidth = doc.page.width - headingX * 2;
  doc.image(nisanaLogoPath, 24, 22, { fit: [logoWidth, 58] });
  doc.image(municipalityLogoPath, doc.page.width - 24 - logoWidth, 22, { fit: [logoWidth, 58] });
  doc.font('NepaliBold').fontSize(16).text('फिदिम नगरपालिका', headingX, 22, { width: headingWidth, align: 'center', lineBreak: false });
  doc.font('Nepali').fontSize(12).text('फिदिम नगरकार्यपालिकाको कार्यालय', headingX, 44, { width: headingWidth, align: 'center', lineBreak: false });
  doc.fontSize(10).text('पशुपन्छी तथा मत्स्य विकास शाखा, फिदिम, पाँचथर, कोशी प्रदेश', headingX, 61, { width: headingWidth, align: 'center', lineBreak: false });
  doc.font('NepaliBold').fontSize(16).text(officeReportTitles[reportData.reportType], headingX, 77, { width: headingWidth, align: 'center', lineBreak: false });
  doc.font('Nepali').fontSize(10).text(`अवधि: ${getOfficePeriodLabel(reportData.periodLabel)}`, headingX, 98, { width: headingWidth, align: 'center', lineBreak: false });
  doc.y = 120;
};

const drawOfficePdfHeader = (doc, reportType, widths, x, y) => {
  const register = reportType === 'ai-register';
  const topHeight = 24;
  const subHeight = 25;
  const positions = [x];
  widths.forEach((width) => positions.push(positions[positions.length - 1] + width));
  if (register) {
    const spans = [
      [0, 1, 'क्रं.स.', true], [1, 1, 'कृषकको नाम', true], [2, 1, 'वडा नं.', true], [3, 1, 'ठाउँको नाम', true],
      [4, 5, 'पशु विवरण', false], [9, 1, 'स्थानीय/उन्नत', true], [10, 2, 'प्रयोग गरिएको सिमेन', false],
      [12, 1, 'कृ.ग. मिति', true], [13, 1, 'सम्पर्क नं.', true], [14, 1, 'पटक', true],
      [15, 2, 'गर्भ परीक्षण', false], [17, 1, 'कैफियत', true],
    ];
    for (const [start, span, label, fullHeight] of spans) {
      const cellX = positions[start];
      const cellWidth = positions[start + span] - cellX;
      drawPdfCell(doc, label, cellX, y, cellWidth, fullHeight ? topHeight + subHeight : topHeight, { bold: true });
    }
    const labels = ['किसिम', 'जात', 'रंग', 'नाम/संकेत नं.', 'वेत/उमेर/वर्ष', 'सिमेन नं.', 'सिमेन जात', 'मिति', '+/-'];
    const columns = [4, 5, 6, 7, 8, 10, 11, 15, 16];
    labels.forEach((label, index) => drawPdfCell(doc, label, positions[columns[index]], y + topHeight, widths[columns[index]], subHeight, { bold: true, fontSize: 8 }));
  } else {
    const fullHeight = topHeight + subHeight + 26;
    [
      [0, 1, 'क्रं.स.', fullHeight], [1, 1, 'प्राविधिकको नाम', fullHeight],
      [2, 1, 'ठेगाना', fullHeight], [3, 1, 'इजाजतपत्र नम्बर', fullHeight],
      [4, 12, 'कृत्रिम गर्भाधान संख्या', topHeight], [16, 6, 'प्रयोग गरिएको सिमेन', topHeight],
      [22, 1, 'कुल जम्मा', fullHeight],
    ].forEach(([start, span, label, height]) => {
      drawPdfCell(doc, label, positions[start], y, positions[start + span] - positions[start], height, { bold: true, fontSize: 7.5 });
    });
    [['गाई', 4], ['भैंसी', 7], ['बाख्रा', 10], ['बंगुर', 13]].forEach(([label, start]) =>
      drawPdfCell(doc, label, positions[start], y + topHeight, positions[start + 3] - positions[start], subHeight, { bold: true })
    );
    ['स्थानीय', 'उन्नत', 'जम्मा', 'स्थानीय', 'उन्नत', 'जम्मा', 'स्थानीय', 'उन्नत', 'जम्मा', 'स्थानीय', 'उन्नत', 'जम्मा']
      .forEach((label, index) => drawPdfCell(doc, label, positions[4 + index], y + topHeight + subHeight, widths[4 + index], 26, { bold: true, fontSize: 8 }));
    ['जर्सी', 'होलस्टिन', 'मुर्रा', 'गिर', 'साहिवाल', 'बोयर'].forEach((label, index) =>
      drawPdfCell(doc, label, positions[16 + index], y + topHeight, widths[16 + index], subHeight + 26, { bold: true, fontSize: 8 })
    );
  }
  return y + (register ? topHeight + subHeight : topHeight + subHeight + 26);
};

const exportOfficeReportPdf = (reportData, res) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="phidim-${reportData.reportType}-report.pdf"`);
  const doc = new PDFDocument({ margin: 24, size: 'A3', layout: 'landscape', autoFirstPage: false });
  doc.registerFont('Nepali', devanagariFontPath);
  doc.registerFont('NepaliBold', devanagariBoldFontPath);
  doc.pipe(res);
  const register = reportData.reportType === 'ai-register';
  const availableWidth = 1140;
  const rawWidths = register
    ?     [25, 82, 34, 86, 45, 54, 38, 58, 60, 48, 48, 56, 55, 55, 28, 54, 30, 82]
    : [28, 100, 100, 70, ...Array(12).fill(45), ...Array(6).fill(48), 55];
  const scale = availableWidth / rawWidths.reduce((sum, width) => sum + width, 0);
  const widths = rawWidths.map((width) => width * scale);
  const pageRows = register
    ? (reportData.records || []).map((record, index) => getRegisterExcelRow(record, index))
    : (reportData.providerProgressRows || []).map(getProviderProgressExcelRow);
  const rows = pageRows.length
    ? pageRows
    : [Array.from({ length: register ? 18 : 23 }, (_, index) => index === 2 ? 'यस अवधिमा कुनै अभिलेख भेटिएन।' : '')];
  let rowIndex = 0;
  const drawPage = () => {
    doc.addPage({ size: 'A3', layout: 'landscape', margin: 24 });
    addOfficePdfHeading(doc, reportData);
    const x = 24;
    let y = doc.y;
    y = drawOfficePdfHeader(doc, reportData.reportType, widths, x, y);
    const rowHeight = 40;
    const pageBottom = doc.page.height - 140;
    while (rowIndex < rows.length && y + rowHeight < pageBottom) {
      const cells = rows[rowIndex];
      let cellX = x;
      cells.forEach((cell, index) => {
        drawPdfCell(doc, cell, cellX, y, widths[index], rowHeight, { fontSize: 8.5 });
        cellX += widths[index];
      });
      y += rowHeight;
      rowIndex += 1;
    }
    if (rowIndex >= rows.length) {
      if (y + rowHeight + 84 > doc.page.height - 24) {
        doc.addPage({ size: 'A3', layout: 'landscape', margin: 24 });
        addOfficePdfHeading(doc, reportData);
        y = drawOfficePdfHeader(doc, reportData.reportType, widths, x, doc.y);
      }
      let totalValues;
      if (register) {
        const totalWidth = widths.slice(0, 17).reduce((sum, width) => sum + width, 0);
        drawPdfCell(doc, 'जम्मा सेवा संख्या', x, y, totalWidth, rowHeight, { bold: true });
        drawPdfCell(doc, nepaliDigits((reportData.records || []).length), x + totalWidth, y, widths[17], rowHeight, { bold: true });
      } else {
        const totals = getProviderProgressTotals(reportData.providerProgressRows || []);
        const totalWidth = widths.slice(0, 4).reduce((sum, width) => sum + width, 0);
        drawPdfCell(doc, 'जम्मा', x, y, totalWidth, rowHeight, { bold: true });
        totalValues = [
          ...['Cow', 'Buffalo', 'Goat', 'Other'].flatMap((animal) => [
            totals.animals[animal].Local,
            totals.animals[animal].Improved,
            totals.animals[animal].total,
          ]),
          ...['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((semen) => totals.semen[semen]),
          totals.total,
        ];
        let totalX = x + totalWidth;
        totalValues.forEach((value, index) => {
          drawPdfCell(doc, nepaliDigits(value), totalX, y, widths[index + 4], rowHeight, { bold: true });
          totalX += widths[index + 4];
        });
      }
      y += rowHeight;
      const midpoint = doc.page.width / 2;
      doc.font('Nepali').fontSize(10).text('तयार गर्ने', 55, y + 20, { width: midpoint - 90, align: 'center' });
      doc.text('प्रमाणित गर्ने', midpoint + 35, y + 20, { width: midpoint - 90, align: 'center' });
      doc.fontSize(9).text('नाम: ____________________', 55, y + 42, { width: midpoint - 90, align: 'center' });
      doc.text(`नाम: ${reportData.reportCertifierName || '____________________'}`, midpoint + 35, y + 42, { width: midpoint - 90, align: 'center' });
      doc.text('पद: ____________________', 55, y + 58, { width: midpoint - 90, align: 'center' });
      doc.text(`पद: ${reportData.reportCertifierPosition || '____________________'}`, midpoint + 35, y + 58, { width: midpoint - 90, align: 'center' });
      return;
    }
  };
  while (rowIndex < rows.length) drawPage();
  doc.end();
};

export const exportReportExcel = async (reportData, res) => {
  if (officeReportTitles[reportData.reportType]) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'फिदिम नगरपालिका';
    workbook.created = new Date();
    addOfficeExcelSheet(workbook, reportData);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="phidim-${reportData.reportType}-report.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
    return;
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Phidim Municipality AI Service Management System';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Value', key: 'value', width: 42 },
  ];

  summarySheet.addRow({ metric: 'Municipality', value: reportData.municipalityName });
  summarySheet.addRow({ metric: 'Report Title', value: reportData.reportTitle });
  summarySheet.addRow({ metric: 'Reporting Period', value: reportData.periodLabel });
  const generatedAt = new Date(reportData.generatedAt);
  summarySheet.addRow({
    metric: 'Generated Date (BS)',
    value: `${formatBsDate(generatedAt)} ${generatedAt.toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Kathmandu',
      hour: '2-digit',
      minute: '2-digit',
    })}`,
  });
  summarySheet.addRow({ metric: 'Total AI Services', value: reportData.summary.totalServices });
  summarySheet.addRow({ metric: 'Total Farmers Served', value: reportData.summary.totalFarmersServed });
  summarySheet.addRow({ metric: 'Total Service Charges (NPR)', value: reportData.summary.totalRevenue });
  summarySheet.getRow(1).font = { bold: true };

  summarySheet.addRow({});
  summarySheet.addRow({ metric: 'Animal-wise Statistics', value: 'Count' }).font = { bold: true };
  reportData.animalStats.forEach((a) => summarySheet.addRow({ metric: a.animalType, value: a.count }));

  summarySheet.addRow({});
  summarySheet.addRow({ metric: 'Ward-wise Statistics', value: 'Count' }).font = { bold: true };
  reportData.wardStats.forEach((w) => summarySheet.addRow({ metric: w.ward, value: w.count }));

  summarySheet.addRow({});
  summarySheet.addRow({ metric: 'Provider-wise Statistics', value: 'Count' }).font = { bold: true };
  reportData.providerStats.forEach((p) => summarySheet.addRow({ metric: p.providerName, value: p.count }));

  const detailSheet = workbook.addWorksheet('Service Records');
  detailSheet.columns = [
    { header: 'क्रं.स.', key: 'serialNumber', width: 8 },
    { header: 'कृषकको नाम', key: 'farmerName', width: 22 },
    { header: 'वडा', key: 'farmerWard', width: 8 },
    { header: 'ठाउँको नाम', key: 'farmerAddress', width: 28 },
    { header: 'सेवा संकेत नं.', key: 'serviceId', width: 22 },
    { header: 'कृत्रिम गर्भाधान मिति (वि.सं.)', key: 'serviceDate', width: 18 },
    { header: 'सम्पर्क नम्बर', key: 'farmerPhone', width: 15 },
    { header: 'पशु किसिम', key: 'animalType', width: 12 },
    { header: 'नाम/संकेत नं.', key: 'animalTagNumber', width: 14 },
    { header: 'जात', key: 'animalBreed', width: 18 },
    { header: 'वेत/उमेर/वर्ष', key: 'animalAgeLactation', width: 22 },
    { header: 'रंग', key: 'animalColor', width: 12 },
    { header: 'स्थानीय/उन्नत', key: 'animalOrigin', width: 14 },
    { header: 'सिमेन नं.', key: 'semenBatchNumber', width: 14 },
    { header: 'प्रयोग गरिएको सिमेन', key: 'semenBreed', width: 18 },
    { header: 'पटक', key: 'attemptCount', width: 8 },
    { header: 'गर्भ परिक्षण मिति', key: 'pregnancyCheckDate', width: 18 },
    { header: 'गर्भ परिक्षण (+/-)', key: 'pregnancyResult', width: 16 },
    { header: 'कैफियत', key: 'remarks', width: 28 },
    { header: 'प्राविधिक', key: 'providerName', width: 22 },
  ];
  detailSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  detailSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF166534' } };
  detailSheet.eachRow((row, rowNumber) => {
    row.height = rowNumber === 1 ? 36 : 30;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { ...(cell.font || {}), name: 'Noto Sans Devanagari', size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
  });
  detailSheet.views = [{ state: 'frozen', ySplit: 1 }];
  detailSheet.pageSetup = {
    paperSize: 8,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };

  reportData.records.forEach((r, index) => {
    detailSheet.addRow({
      serialNumber: nepaliDigits(index + 1),
      farmerWard: nepaliDigits(r.farmerWard),
      farmerName: r.farmerName,
      serviceId: r.serviceId,
      serviceDate: formatBsDate(r.serviceDate),
      farmerPhone: r.farmerPhone,
      farmerAddress: r.farmerAddress || '',
      animalType: animalNames[r.animalType] || r.animalType,
      animalTagNumber: r.animalTagNumber,
      animalBreed: r.animalBreed,
      animalAgeLactation: r.animalAgeLactation || '',
      animalColor: r.animalColor || '',
      animalOrigin: r.animalOrigin === 'Improved' ? 'उन्नत' : r.animalOrigin === 'Local' ? 'स्थानीय' : '',
      semenBatchNumber: r.semenBatchNumber || '-',
      semenBreed: r.semenBreed,
      attemptCount: r.attemptCount || 1,
      pregnancyCheckDate: formatBsDate(r.pregnancyCheckDate),
      pregnancyResult: r.pregnancyResult === 'Positive' ? '+' : r.pregnancyResult === 'Negative' ? '-' : '',
      remarks: r.remarks || '',
      providerName: r.providerName,
    });
  });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="phidim-ai-service-report.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
};

export const exportReportPdf = (reportData, res) => {
  if (officeReportTitles[reportData.reportType]) {
    exportOfficeReportPdf(reportData, res);
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="phidim-ai-service-report.pdf"');

  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.pipe(res);

  doc.fillColor('#166534').fontSize(16).font('Helvetica-Bold').text('PHIDIM MUNICIPALITY', { align: 'center' });
  doc.fillColor('#334155').fontSize(11).font('Helvetica').text('फिदिम नगरपालिका, पाँचथर, कोशी प्रदेश', { align: 'center' });
  doc.moveDown(0.4);
  doc.fillColor('#0f172a').fontSize(13).font('Helvetica-Bold').text(reportData.reportTitle, { align: 'center' });
  doc.moveDown(0.5);

  doc.fontSize(9).font('Helvetica').fillColor('#475569');
  doc.text(`Reporting Period: ${reportData.periodLabel}`);
  const generatedAt = new Date(reportData.generatedAt);
  doc.text(
    `Generated At (BS): ${formatBsDate(generatedAt)} ${generatedAt.toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Kathmandu',
      hour: '2-digit',
      minute: '2-digit',
    })}`
  );
  doc.moveDown(0.6);

  doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Executive Summary');
  doc.fontSize(10).font('Helvetica').fillColor('#1e293b');
  doc.text(`Total AI Services: ${reportData.summary.totalServices}   |   Total Farmers Served: ${reportData.summary.totalFarmersServed}   |   Total Charges: NPR ${reportData.summary.totalRevenue}`);
  doc.moveDown(0.8);

  if (reportData.animalStats.length > 0) {
    doc.fontSize(10).font('Helvetica-Bold').text('Animal-wise Breakdown');
    doc.fontSize(9).font('Helvetica').text(reportData.animalStats.map((a) => `${a.animalType}: ${a.count}`).join('   |   '));
    doc.moveDown(0.6);
  }

  if (reportData.wardStats.length > 0) {
    doc.fontSize(10).font('Helvetica-Bold').text('Ward-wise Breakdown');
    doc.fontSize(9).font('Helvetica').text(reportData.wardStats.map((w) => `${w.ward}: ${w.count}`).join('   |   '));
    doc.moveDown(0.6);
  }

  if (reportData.providerStats.length > 0) {
    doc.fontSize(10).font('Helvetica-Bold').text('Provider-wise Breakdown');
    doc.fontSize(9).font('Helvetica').text(reportData.providerStats.map((p) => `${p.providerName}: ${p.count}`).join('   |   '));
    doc.moveDown(0.8);
  }

  doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a').text('Detailed Service Records');
  doc.moveDown(0.3);

  if (reportData.records.length === 0) {
    doc.fontSize(9).font('Helvetica').fillColor('#64748b').text('No AI service records matched the selected filters.');
  } else {
    reportData.records.slice(0, 150).forEach((r, idx) => {
      if (doc.y > 740) doc.addPage();
      const dateStr = formatBsDate(r.serviceDate);
      doc
        .fontSize(8.5)
        .font('Helvetica-Bold')
        .fillColor('#0f172a')
        .text(`${idx + 1}. ${r.serviceId} (${dateStr}) — ${r.farmerName} (Ward ${r.farmerWard}, ${r.farmerPhone})`);
      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#334155')
        .text(
          `   Address: ${r.farmerAddress || '-'} | Animal: ${r.animalType} [${r.animalTagNumber || '-'}] ${r.animalBreed} | Age/Lactation: ${r.animalAgeLactation || '-'} | Repeat: ${formatBsDate(r.probableRepeatDate) || '-'} | Calving: ${formatBsDate(r.calvingDate) || '-'} | Semen: ${r.semenBreed}${
            r.semenBatchNumber ? ` (Batch ${r.semenBatchNumber})` : ''
          } | Provider: ${r.providerName} | Charge: NPR ${r.serviceCharge || 0}`
        );
      doc.moveDown(0.25);
    });
  }

  doc.end();
};

export const exportReportCsv = (reportData, res) => {
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'क्रं.स.',
    'कृषकको नाम',
    'वडा',
    'ठाउँको नाम',
    'सेवा संकेत नं.',
    'कृत्रिम गर्भाधान मिति',
    'कृषक सम्पर्क नम्बर',
    'पशु किसिम',
    'नाम/संकेत नं.',
    'जात',
    'रंग',
    'स्थानीय/उन्नत',
    'वेत/उमेर/वर्ष',
    'सिमेन नं.',
    'प्रयोग गरिएको सिमेन',
    'पटक',
    'गर्भ परिक्षण मिति',
    'गर्भ परिक्षण (+/-)',
    'कैफियत',
    'प्राविधिक',
  ];

  const rows = reportData.records.map((r, index) =>
    [
      nepaliDigits(index + 1),
      r.farmerName,
      nepaliDigits(r.farmerWard),
      r.farmerAddress || '',
      r.serviceId,
      formatBsDate(r.serviceDate),
      r.farmerPhone,
      animalNames[r.animalType] || r.animalType,
      r.animalTagNumber,
      r.animalBreed,
      r.animalColor || '',
      r.animalOrigin === 'Improved' ? 'उन्नत' : r.animalOrigin === 'Local' ? 'स्थानीय' : '',
      r.animalAgeLactation || '',
      r.semenBatchNumber || '',
      r.semenBreed,
      r.attemptCount || 1,
      formatBsDate(r.pregnancyCheckDate),
      r.pregnancyResult === 'Positive' ? '+' : r.pregnancyResult === 'Negative' ? '-' : '',
      r.remarks || '',
      r.providerName,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = [
    `# ${reportData.municipalityName}`,
    `# ${reportData.reportTitle} (${reportData.periodLabel})`,
    `# Total Services: ${reportData.summary.totalServices}, Farmers Served: ${reportData.summary.totalFarmersServed}`,
    headers.join(','),
    ...rows,
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="phidim-ai-service-report.csv"');
  res.send(csvContent);
};
