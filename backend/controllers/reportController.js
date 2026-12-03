import {
  exportReportExcel,
  exportReportPdf,
  generateReportData,
} from '../services/reportService.js';
import {
  exportTreatmentReportExcel,
  generateTreatmentReportData,
} from '../services/treatmentReportService.js';

export const buildDownloadQuery = (query) => ({
  ...query,
  reportType: query.reportType || 'custom',
});

export const scopeReportQuery = (query, req) => {
  if (req.user.role !== 'admin') return query;
  if (!req.providerProfile) return null;
  return { ...query, providerId: req.providerProfile._id.toString() };
};

export const getReportJson = (forcedType) => async (req, res) => {
  try {
    const reportQuery = {
      ...req.query,
      reportType: forcedType || req.query.reportType || 'custom',
    };
    const query = scopeReportQuery(reportQuery, req);
    if (!query) return res.status(404).json({ message: 'Provider profile not found.' });
    const reportData = await generateReportData(query);
    res.json(reportData);
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate report.' });
  }
};

export const downloadExcelReport = async (req, res) => {
  try {
    const query = scopeReportQuery(buildDownloadQuery(req.query), req);
    if (!query) return res.status(404).json({ message: 'Provider profile not found.' });
    const reportData = await generateReportData(query);
    await exportReportExcel(reportData, res);
  } catch (error) {
    res.status(500).json({ message: 'Failed to export Excel report.' });
  }
};

export const downloadPdfReport = async (req, res) => {
  try {
    const query = scopeReportQuery(buildDownloadQuery(req.query), req);
    if (!query) return res.status(404).json({ message: 'Provider profile not found.' });
    const reportData = await generateReportData(query);
    exportReportPdf(reportData, res);
  } catch {
    res.status(500).json({ message: 'Failed to export PDF report.' });
  }
};

export const getTreatmentReport = async (req, res) => {
  try {
    const report = await generateTreatmentReportData(req.query, req.user, req.providerProfile);
    res.json(report);
  } catch (error) {
    const status = /not found/i.test(error.message) ? 404 : /invalid/i.test(error.message) ? 400 : 500;
    res.status(status).json({
      message: status === 400 || status === 404 ? error.message : 'Failed to generate treatment report.',
    });
  }
};

export const downloadTreatmentExcelReport = async (req, res) => {
  try {
    const report = await generateTreatmentReportData(req.query, req.user, req.providerProfile);
    await exportTreatmentReportExcel(report, res);
  } catch (error) {
    const status = /not found/i.test(error.message) ? 404 : /invalid/i.test(error.message) ? 400 : 500;
    res.status(status).json({
      message: status === 400 || status === 404 ? error.message : 'Failed to export treatment report.',
    });
  }
};

