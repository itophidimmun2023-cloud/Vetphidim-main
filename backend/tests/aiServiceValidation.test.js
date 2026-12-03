import assert from 'node:assert/strict';
import test from 'node:test';
import { PassThrough } from 'node:stream';
import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import { createAIService } from '../controllers/aiServiceController.js';
import AIService from '../models/AIService.js';
import Provider from '../models/Provider.js';
import SystemSetting from '../models/SystemSetting.js';
import { buildDownloadQuery } from '../controllers/reportController.js';
import {
  buildReportFilter,
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
  generateReportData,
} from '../services/reportService.js';

test('accepts a manually entered AI service without linked farmer or animal profiles', async () => {
  const record = new AIService({
    serviceId: 'AI-PHD-TEST',
    farmerName: 'Test Farmer',
    farmerPhone: '9800000000',
    farmerAddress: 'Ward 1, Phidim',
    farmerWard: 1,
    animalType: 'Cow',
    animalBreed: 'Jersey Cross',
    animalAgeLactation: '4 years / 2nd lactation',
    serviceDate: new Date('2025-04-14T00:00:00.000Z'),
    probableRepeatDate: new Date('2025-05-05T00:00:00.000Z'),
    calvingDate: new Date('2026-01-14T00:00:00.000Z'),
    providerId: new mongoose.Types.ObjectId(),
    providerName: 'Test Provider',
    semenBreed: 'Holstein Friesian',
    serviceLocation: 'Ward 1, Phidim',
  });

  assert.equal(await record.validate(), undefined);
  assert.equal(record.farmerId, null);
  assert.equal(record.animalId, null);
  assert.equal(record.animalAgeLactation, '4 years / 2nd lactation');
});

test('deduplicates queued service retries without exposing another provider record', async () => {
  const providerId = new mongoose.Types.ObjectId();
  const otherProviderId = new mongoose.Types.ObjectId();
  const existingRecord = { _id: new mongoose.Types.ObjectId(), providerId };
  const originalFindOne = AIService.findOne;
  const request = {
    body: { submissionToken: 'offline_submission_test' },
    user: { role: 'admin' },
    providerProfile: { _id: providerId },
  };
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  AIService.findOne = () => ({ lean: async () => existingRecord });
  try {
    await createAIService(request, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.record, existingRecord);
    assert.equal(response.body.deduplicated, true);

    AIService.findOne = () => ({ lean: async () => ({ ...existingRecord, providerId: otherProviderId }) });
    const conflictingResponse = { ...response };
    await createAIService(request, conflictingResponse);
    assert.equal(conflictingResponse.statusCode, 409);
    assert.equal(conflictingResponse.body.record, undefined);
  } finally {
    AIService.findOne = originalFindOne;
  }
});

test('stores the Nepali report certifier name and position in system settings', async () => {
  const settings = new SystemSetting({
    reportCertifierName: 'परीक्षण अधिकारी',
    reportCertifierPosition: 'शाखा प्रमुख',
  });

  await settings.validate();
  assert.equal(settings.reportCertifierName, 'परीक्षण अधिकारी');
  assert.equal(settings.reportCertifierPosition, 'शाखा प्रमुख');
});

test('builds daily and monthly report ranges using the BS calendar', () => {
  const now = new Date('2025-04-14T12:00:00.000Z');
  const daily = buildReportFilter({ reportType: 'daily' }, now);
  const monthly = buildReportFilter({ reportType: 'monthly' }, now);
  const annual = buildReportFilter({ reportType: 'annual' }, now);
  const officeMonthly = buildReportFilter({ reportType: 'ai-register' }, now);

  assert.equal(daily.filter.serviceDate.$gte.toISOString(), '2025-04-14T00:00:00.000Z');
  assert.equal(daily.periodLabel, '2082/01/01 BS');
  assert.equal(monthly.filter.serviceDate.$gte.toISOString(), '2025-04-14T00:00:00.000Z');
  assert.equal(monthly.filter.serviceDate.$lte.toISOString(), '2025-05-14T23:59:59.999Z');
  assert.match(monthly.periodLabel, /2082/);
  assert.deepEqual(officeMonthly.filter.serviceDate, monthly.filter.serviceDate);
  assert.equal(officeMonthly.periodLabel, monthly.periodLabel);
  assert.equal(annual.filter.serviceDate.$gte.toISOString(), '2025-04-14T00:00:00.000Z');
  assert.equal(annual.filter.serviceDate.$lte.toISOString(), '2026-04-13T23:59:59.999Z');
  assert.equal(annual.periodLabel, '2082 BS');
});

test('preserves selected office report type for generic export endpoints', () => {
  assert.equal(buildDownloadQuery({ reportType: 'ai-register', wardNumber: '2' }).reportType, 'ai-register');
  assert.equal(buildDownloadQuery({ reportType: 'ward-summary' }).reportType, 'ward-summary');
  assert.equal(buildDownloadQuery({}).reportType, 'custom');
});

test('uses BS labels while retaining Gregorian query dates for custom reports', () => {
  const report = buildReportFilter({
    reportType: 'custom',
    startDate: '2025-04-14',
    endDate: '2025-04-20',
  });

  assert.equal(report.filter.serviceDate.$gte.toISOString(), '2025-04-14T00:00:00.000Z');
  assert.equal(report.filter.serviceDate.$lte.toISOString(), '2025-04-20T23:59:59.999Z');
  assert.equal(report.periodLabel, '2082/01/01 to 2082/01/07 BS');
});

test('exports AI service dates in BS and leaves optional dates empty', () => {
  let csv = '';
  const response = {
    setHeader() {},
    send(content) {
      csv = content;
    },
  };

  exportReportCsv({
    municipalityName: 'Phidim Municipality',
    reportTitle: 'AI Service Report',
    periodLabel: 'Baisakh 2082 BS',
    summary: { totalServices: 1, totalFarmersServed: 1 },
    records: [{
      serviceId: 'AI-PHD-TEST',
      serviceDate: new Date('2025-04-14T00:00:00.000Z'),
      farmerName: 'Test Farmer',
      farmerPhone: '9800000000',
      farmerAddress: 'Ward 1, Phidim',
      farmerWard: 1,
      animalType: 'Cow',
      animalTagNumber: '',
      animalBreed: 'Jersey Cross',
      animalAgeLactation: '4 years / 2nd lactation',
      probableRepeatDate: null,
      calvingDate: null,
      semenBreed: 'Holstein Friesian',
      providerName: 'Test Provider',
      serviceLocation: 'Ward 1, Phidim',
      serviceCharge: 150,
      status: 'Completed',
      remarks: '',
    }],
  }, response);

  assert.match(csv, /कृत्रिम गर्भाधान मिति/);
  assert.match(csv, /2082\/01\/01/);
  assert.match(csv, /4 years \/ 2nd lactation/);
  assert.match(csv, /१,Test Farmer,१,"Ward 1, Phidim",/);
});

test('exports the monthly office report as a Nepali workbook and PDF', async () => {
  const reportData = {
    reportType: 'ai-register',
    reportTitle: 'मासिक कृत्रिम गर्भाधान प्रगति रिपोर्टिङ',
    periodLabel: 'Baisakh 2082 BS',
    reportCertifierName: 'परीक्षण अधिकारी',
    reportCertifierPosition: 'शाखा प्रमुख',
    records: [{
      farmerName: 'परीक्षण कृषक',
      farmerAddress: 'फिदिम',
      farmerWard: 1,
      animalType: 'Cow',
      animalBreed: 'जर्सी',
      animalOrigin: 'Improved',
      semenBreed: 'Jersey',
      serviceDate: new Date('2025-04-14T00:00:00.000Z'),
      farmerPhone: '9800000000',
      attemptCount: 1,
      pregnancyCheckDate: null,
      pregnancyResult: '',
    }],
  };
  const excelStream = new PassThrough();
  const excelChunks = [];
  excelStream.setHeader = () => {};
  excelStream.on('data', (chunk) => excelChunks.push(chunk));
  const excelFinished = new Promise((resolve, reject) => {
    excelStream.on('end', resolve);
    excelStream.on('error', reject);
  });
  await exportReportExcel(reportData, excelStream);
  await excelFinished;

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.concat(excelChunks));
  const reportSheet = workbook.getWorksheet('मासिक प्रगति');
  assert.equal(reportSheet.getCell('A4').value, 'मासिक कृत्रिम गर्भाधान प्रगति रिपोर्टिङ');
  assert.equal(reportSheet.getCell('A5').value, 'अवधि: बैशाख २०८२ वि.सं.');
  assert.equal(reportSheet.getCell('C6').value, 'वडा नं.');
  assert.equal(reportSheet.getCell('D6').value, 'ठाउँको नाम');
  assert.equal(reportSheet.getCell('B8').value, 'परीक्षण कृषक');
  assert.equal(reportSheet.getCell('C8').value, '१');
  assert.equal(reportSheet.getCell('D8').value, 'फिदिम');
  assert.equal(reportSheet.getCell('C8').font.size, 11);
  assert.equal(reportSheet.getCell('C8').alignment.wrapText, true);
  assert.ok(reportSheet.getSheetValues().flat().includes('नाम: परीक्षण अधिकारी'));

  const progressStream = new PassThrough();
  const progressChunks = [];
  progressStream.setHeader = () => {};
  progressStream.on('data', (chunk) => progressChunks.push(chunk));
  const progressFinished = new Promise((resolve, reject) => {
    progressStream.on('end', resolve);
    progressStream.on('error', reject);
  });
  await exportReportExcel({
    ...reportData,
    reportType: 'ward-summary',
    providerProgressRows: [{
      providerName: 'परीक्षण प्राविधिक',
      providerAddress: 'फिदिम',
      providerLicenseNumber: 'LIC-42',
      animals: {
        Cow: { Local: 0, Improved: 1, total: 1 },
        Buffalo: { Local: 0, Improved: 0, total: 0 },
        Goat: { Local: 0, Improved: 0, total: 0 },
      },
      semen: { Jersey: 0, Holstein: 0, Murrah: 0, Gir: 0, Sahiwal: 0 },
      total: 1,
    }],
  }, progressStream);
  await progressFinished;
  const progressWorkbook = new ExcelJS.Workbook();
  await progressWorkbook.xlsx.load(Buffer.concat(progressChunks));
  const progressSheet = progressWorkbook.getWorksheet('प्राविधिक प्रगति');
  assert.equal(progressSheet.getCell('A4').value, 'कृत्रिम गर्भाधानको प्रगति विवरण');
  assert.equal(progressSheet.getCell('B6').value, 'कृत्रिम गर्भाधान गर्ने प्राविधिकको नाम');
  assert.equal(progressSheet.getCell('D6').value, 'इजाजतपत्र नम्बर');
  assert.equal(progressSheet.getCell('Q6').value, 'प्रयोग गरिएको सिमेन');
  assert.equal(progressSheet.getCell('V7').value, 'बोयर');
  assert.equal(progressSheet.getCell('B9').value, 'परीक्षण प्राविधिक');
  assert.equal(progressSheet.getCell('C9').value, 'फिदिम');
  assert.equal(progressSheet.getCell('D9').value, 'LIC-42');
  assert.equal(progressSheet.getCell('V9').value, '०');
  assert.equal(progressSheet.getCell('W9').value, '१');
  assert.equal(progressSheet.getCell('W10').value, '१');

  for (const reportType of ['ai-register', 'ward-summary']) {
    const pdfStream = new PassThrough();
    const pdfChunks = [];
    pdfStream.setHeader = () => {};
    pdfStream.on('data', (chunk) => pdfChunks.push(chunk));
    const pdfFinished = new Promise((resolve, reject) => {
      pdfStream.on('end', resolve);
      pdfStream.on('error', reject);
    });
    exportReportPdf({
      ...reportData,
      reportType,
      providerProgressRows: [{
        providerName: 'परीक्षण प्राविधिक',
        providerAddress: 'फिदिम',
        providerLicenseNumber: 'LIC-42',
        animals: {
          Cow: { Local: 0, Improved: 1, total: 1 },
          Buffalo: { Local: 0, Improved: 0, total: 0 },
          Goat: { Local: 0, Improved: 0, total: 0 },
        },
        semen: { Jersey: 0, Holstein: 0, Murrah: 0, Gir: 0, Sahiwal: 0, Boer: 1 },
        total: 1,
      }],
    }, pdfStream);
    await pdfFinished;
    const pdf = Buffer.concat(pdfChunks);
    assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
    assert.ok(pdf.length > 1000);
  }

  const emptyPdfStream = new PassThrough();
  const emptyPdfChunks = [];
  emptyPdfStream.setHeader = () => {};
  emptyPdfStream.on('data', (chunk) => emptyPdfChunks.push(chunk));
  const emptyPdfFinished = new Promise((resolve, reject) => {
    emptyPdfStream.on('end', resolve);
    emptyPdfStream.on('error', reject);
  });
  exportReportPdf({ ...reportData, reportType: 'ward-summary', records: [], providerProgressRows: [] }, emptyPdfStream);
  await emptyPdfFinished;
  assert.equal(Buffer.concat(emptyPdfChunks).subarray(0, 4).toString(), '%PDF');
});

test('builds the progress report with provider license and goat Boer counts', async () => {
  const providerId = new mongoose.Types.ObjectId();
  const originalFind = AIService.find;
  const originalProviderFind = Provider.find;
  const originalSystemSettingFindOne = SystemSetting.findOne;

  AIService.find = () => ({
    sort: () => ({
      lean: async () => [{
        _id: new mongoose.Types.ObjectId(),
        providerId,
        providerName: 'परीक्षण प्राविधिक',
        farmerName: 'परीक्षण कृषक',
        farmerPhone: '9800000000',
        farmerWard: 1,
        animalType: 'Goat',
        animalBreed: 'बोयर',
        animalOrigin: 'Improved',
        semenBreed: 'Other',
        serviceDate: new Date('2025-04-14T00:00:00.000Z'),
        serviceCharge: 0,
      }],
    }),
  });
  Provider.find = () => ({
    select: () => ({
      lean: async () => [{
        _id: providerId,
        fullName: 'परीक्षण प्राविधिक',
        permanentAddress: 'फिदिम',
        licenseNumber: 'LIC-42',
        isActive: true,
      }],
    }),
  });
  SystemSetting.findOne = () => ({
    select: () => ({ lean: async () => null }),
  });

  try {
    const report = await generateReportData({ reportType: 'ward-summary' });
    assert.equal(report.providerProgressRows.length, 1);
    assert.equal(report.providerProgressRows[0].providerLicenseNumber, 'LIC-42');
    assert.equal(report.providerProgressRows[0].providerWard, undefined);
    assert.equal(report.providerProgressRows[0].animals.Goat.total, 1);
    assert.equal(report.providerProgressRows[0].semen.Boer, 1);
    assert.equal(report.providerProgressRows[0].semen.Jersey, 0);
  } finally {
    AIService.find = originalFind;
    Provider.find = originalProviderFind;
    SystemSetting.findOne = originalSystemSettingFindOne;
  }
});
