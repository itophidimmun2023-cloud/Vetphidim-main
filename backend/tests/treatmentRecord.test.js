import assert from 'node:assert/strict';
import test from 'node:test';
import { PassThrough } from 'node:stream';
import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import { scopeReportQuery } from '../controllers/reportController.js';
import TreatmentRecord from '../models/TreatmentRecord.js';
import {
  buildTreatmentReportFilter,
  exportTreatmentReportExcel,
} from '../services/treatmentReportService.js';

const makeRecord = (animalType, animalDetail) => new TreatmentRecord({
  treatmentId: 'TR-TEST',
  farmerName: 'परीक्षण किसान',
  farmerAddress: 'फिदिम',
  farmerPhone: '9800000000',
  farmerWard: 1,
  animalType,
  animalDetail,
  problem: 'उपचार',
  treatment: 'सामान्य परीक्षण उपचार',
  serviceDate: new Date('2026-01-01T00:00:00.000Z'),
  providerId: new mongoose.Types.ObjectId(),
  providerName: 'परीक्षण प्राविधिक',
  createdBy: new mongoose.Types.ObjectId(),
});

test('accepts animal details for their selected treatment animal type', async () => {
  const record = makeRecord('Goat', 'खसी');
  assert.equal(await record.validate(), undefined);
});

test('rejects treatment animal details that belong to a different animal type', async () => {
  const record = makeRecord('Cow', 'खसी');
  await assert.rejects(record.validate(), /Animal detail does not match/);
});

test('forces provider treatment reports to the signed-in provider', () => {
  const providerId = new mongoose.Types.ObjectId();
  const otherProviderId = new mongoose.Types.ObjectId();
  const filter = buildTreatmentReportFilter(
    { providerId: otherProviderId.toString(), wardNumber: '3' },
    { role: 'admin' },
    { _id: providerId }
  );
  assert.equal(filter.providerId.toString(), providerId.toString());
  assert.equal(filter.farmerWard, 3);
});

test('forces AI reports to the signed-in provider even when another provider is requested', () => {
  const providerId = new mongoose.Types.ObjectId();
  const otherProviderId = new mongoose.Types.ObjectId();
  const query = scopeReportQuery(
    { providerId: otherProviderId.toString(), reportType: 'monthly' },
    { user: { role: 'admin' }, providerProfile: { _id: providerId } }
  );
  assert.equal(query.providerId, providerId.toString());
  assert.equal(query.reportType, 'monthly');
});

test('exports treatment report with municipal logos and ward as the second column', async () => {
  const stream = new PassThrough();
  const chunks = [];
  stream.setHeader = () => {};
  stream.on('data', (chunk) => chunks.push(chunk));
  const finished = new Promise((resolve, reject) => {
    stream.on('end', resolve);
    stream.on('error', reject);
  });
  await exportTreatmentReportExcel({
    reportTitle: 'पशु उपचार सेवा प्रतिवेदन',
    periodLabel: 'सबै अभिलेख',
    records: [{
      farmerWard: 3,
      farmerName: 'परीक्षण किसान',
      farmerAddress: 'फिदिम',
      farmerPhone: '9800000000',
      animalType: 'Goat',
      animalDetail: 'खसी',
      problem: 'उपचार',
      treatment: 'सामान्य परीक्षण',
      serviceDate: new Date('2026-01-01T00:00:00.000Z'),
      providerName: 'परीक्षण प्राविधिक',
    }],
  }, stream);
  await finished;

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.concat(chunks));
  const sheet = workbook.getWorksheet('पशु उपचार');
  assert.equal(sheet.getCell('A5').value, 'क्रं.स.');
  assert.equal(sheet.getCell('B5').value, 'वडा');
  assert.equal(sheet.getCell('B6').value, '३');
  assert.equal(sheet.getImages().length, 2);
});
