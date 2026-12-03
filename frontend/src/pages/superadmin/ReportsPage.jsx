import { FileSpreadsheet, Filter, Printer } from 'lucide-react';
import { Fragment, useCallback, useEffect, useState } from 'react';
import NepaliDatePicker from '../../components/NepaliDatePicker.jsx';
import StatCard from '../../components/StatCard.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDate, PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';
import { formatBsDate, toNepaliDigits } from '../../utils/nepaliDate.js';
import nisanaChapLogo from '../../assets/images/NisanaChap.webp';
import phidimMunicipalityLogo from '../../assets/images/Phidim Municipality Logo optimized.jpg';
import { useAuth } from '../../context/AuthContext.jsx';

const getAnimalName = (type) =>
  ({ Cow: 'गाई', Buffalo: 'भैंसी', Goat: 'बाख्रा', Other: 'बंगुर' }[type] || type || 'बंगुर');

export default function ReportsPage() {
  const { user } = useAuth();
  const isProvider = user?.role === 'admin';
  const [filters, setFilters] = useState({
    reportType: 'monthly',
    startDate: '',
    endDate: '',
    wardNumber: '',
    providerId: '',
    animalType: '',
    status: '',
  });
  const [providers, setProviders] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isProvider) return;
    api.get('/providers?limit=100').then((res) => setProviders(res.data.data || [])).catch(() => {});
  }, [isProvider]);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    return params.toString();
  }, [filters]);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const qs = buildQueryString();
      const endpoint =
        filters.reportType === 'daily'
          ? `/reports/daily?${qs}`
          : filters.reportType === 'monthly'
          ? `/reports/monthly?${qs}`
          : filters.reportType === 'annual'
          ? `/reports/annual?${qs}`
          : filters.reportType === 'ai-register'
          ? `/reports/custom?${qs}`
          : filters.reportType === 'ward-summary'
          ? `/reports/custom?${qs}`
          : `/reports/custom?${qs}`;

      const res = await api.get(endpoint);
      setReport(res.data);
    } catch (err) {
      setReport(null);
      setError(err.friendlyMessage || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [buildQueryString, filters.reportType]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleDownload = async (format) => {
    try {
      setExporting(format);
      const params = new URLSearchParams(buildQueryString());
      params.set('reportType', filters.reportType);
      const res = await api.get(`/reports/export/${format}?${params.toString()}`, {
        responseType: 'blob',
      });
      const ext = format === 'excel' ? 'xlsx' : format;
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `phidim-ai-report-${filters.reportType}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.friendlyMessage || `Failed to download ${format.toUpperCase()} report.`);
    } finally {
      setExporting('');
    }
  };

  const printNepaliReport = async () => {
    const printWindow = window.open('', '_blank', 'width=1200,height=800');
    if (!printWindow) {
      setError('प्रिन्ट विन्डो खोल्न अनुमति दिनुहोस्।');
      return;
    }
    try {
      const response = await api.get(`/reports/custom?${buildQueryString()}`);
      const printReport = response.data;
      setReport(printReport);
      const escapeHtml = (value) =>
        String(value ?? '')
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;')
          .replaceAll('"', '&quot;');
      const neDate = (value) => {
        const formatted = formatBsDate(value);
        return formatted ? toNepaliDigits(formatted) : '-';
      };
      const neNumber = (value) => toNepaliDigits(value ?? 0);
      const animalName = (value) =>
        value === 'Cow' ? 'गाई' : value === 'Buffalo' ? 'भैंसी' : value === 'Goat' ? 'बाख्रा' : 'बंगुर';
      const originName = (value) => (value === 'Improved' ? 'उन्नत' : value === 'Local' ? 'स्थानीय' : '-');
      const pregnancyName = (value) => (value === 'Positive' ? '+' : value === 'Negative' ? '-' : '-');
      const semenName = (value) =>
        ({ Jersey: 'जर्सी', Holstein: 'होलस्टिन', 'Holstein Friesian': 'होलस्टिन', Murrah: 'मुर्रा', Gir: 'गिर', Sahiwal: 'साहिवाल' }[value] || value || '-');
      const periodLabel = ['ai-register', 'ward-summary'].includes(filters.reportType)
        ? formatBsDate(new Date(), 'MMMM YYYY')
        : printReport.periodLabel;
      const printTitle = filters.reportType === 'ai-register'
        ? 'मासिक कृत्रिम गर्भाधान प्रगति रिपोर्टिङ'
        : filters.reportType === 'ward-summary'
        ? 'कृत्रिम गर्भाधानको प्रगति विवरण'
        : printReport.reportTitle;

      const body = filters.reportType === 'ai-register'
        ? `
          <div class="record-note">
            <span>प्राविधिकको नाम: ____________________</span>
            <span>पद: पशु सेवा प्राविधिक</span>
            <span>मासिक प्रगति विवरण</span>
          </div>
          <div class="table-wrap">
          <table class="register">
            <thead>
              <tr>
                <th rowspan="2">क्रं.स.</th><th rowspan="2">कृषकको नाम</th>
                <th rowspan="2">वडा</th><th rowspan="2">ठाउँको नाम</th>
                <th colspan="5">पशु</th><th rowspan="2">स्थानीय/<br/>उन्नत</th>
                <th rowspan="2">सिमेन नं.</th><th rowspan="2">प्रयोग गरिएको<br/>सिमेन</th>
                <th rowspan="2">कृ.ग. मिति</th><th rowspan="2">सम्पर्क नं.</th>
                <th rowspan="2">पटक</th><th colspan="2">गर्भ परिक्षण</th>
                <th rowspan="2">कैफियत</th>
              </tr>
              <tr>
                <th>किसिम</th><th>जात</th><th>रंग</th><th>नाम/संकेत नं.</th><th>वेत/उमेर/वर्ष</th>
                <th>मिति</th><th>+/−</th>
              </tr>
            </thead>
            <tbody>
              ${printReport.records.map((r, index) => `
                <tr>
                  <td>${neNumber(index + 1)}</td><td>${escapeHtml(r.farmerName || '-')}</td>
                  <td>${neNumber(r.farmerWard)}</td><td>${escapeHtml(r.farmerAddress || '-')}</td>
                  <td>${animalName(r.animalType)}</td><td>${escapeHtml(r.animalBreed || '-')}</td>
                  <td>${escapeHtml(r.animalColor || '-')}</td><td>${escapeHtml(r.animalTagNumber || '-')}</td>
                  <td>${escapeHtml(r.animalAgeLactation || '-')}</td><td>${originName(r.animalOrigin)}</td>
                  <td>${escapeHtml(r.semenBatchNumber || '-')}</td><td>${escapeHtml(semenName(r.semenBreed))}</td>
                  <td>${neDate(r.serviceDate)}</td><td>${escapeHtml(toNepaliDigits(r.farmerPhone || '-'))}</td>
                  <td>${neNumber(r.attemptCount || 1)}</td><td>${neDate(r.pregnancyCheckDate)}</td>
                  <td>${pregnancyName(r.pregnancyResult)}</td><td>${escapeHtml(r.remarks || '-')}</td>
                </tr>`).join('')}
              ${printReport.records.length === 0 ? '<tr><td colspan="18" class="empty">यस अवधिमा कुनै सेवा अभिलेख भेटिएन।</td></tr>' : ''}
            </tbody>
          </table>
          </div>
          <div class="record-total">जम्मा सेवा संख्या: ${neNumber(printReport.records.length)}</div>`
        : `
          <p class="summary-intro">फिदिम नगरपालिका अन्तर्गत कृत्रिम गर्भाधान सेवाको प्राविधिक अनुसार प्रगति विवरण</p>
          <div class="table-wrap">
          <table class="summary">
            <thead>
              <tr>
                <th rowspan="3">क्रं.स.</th>
                <th rowspan="3">कृत्रिम गर्भाधान गर्ने प्राविधिकको नाम</th><th rowspan="3">ठेगाना</th>
                <th rowspan="3">इजाजतपत्र नम्बर</th>
                <th colspan="12">कृत्रिम गर्भाधान संख्या</th><th colspan="6">प्रयोग गरिएको सिमेन</th><th rowspan="3">कुल जम्मा</th>
              </tr>
              <tr>
                <th colspan="3">गाई</th><th colspan="3">भैंसी</th><th colspan="3">बाख्रा</th><th colspan="3">बंगुर</th>
                <th rowspan="2">जर्सी</th><th rowspan="2">होलस्टिन</th><th rowspan="2">मुर्रा</th>
                <th rowspan="2">गिर</th><th rowspan="2">साहिवाल</th><th rowspan="2">बोयर</th>
              </tr>
              <tr class="subhead">
                ${Array.from({ length: 4 }, () => '<th>स्थानीय</th><th>उन्नत</th><th>जम्मा</th>').join('')}
              </tr>
            </thead>
            <tbody>
              ${(printReport.providerProgressRows || []).map((row, index) => `
                <tr>
                  <td>${neNumber(index + 1)}</td>
                  <td>${escapeHtml(row.providerName || '-')}</td><td>${escapeHtml(row.providerAddress || '-')}</td>
                  <td>${escapeHtml(row.providerLicenseNumber || '-')}</td>
                  ${['Cow', 'Buffalo', 'Goat', 'Other'].map((type) => `
                    <td>${neNumber(row.animals[type]?.Local)}</td><td>${neNumber(row.animals[type]?.Improved)}</td>
                    <td>${neNumber(row.animals[type]?.total)}</td>`).join('')}
                  ${['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((key) => `<td>${neNumber(row.semen?.[key] ?? 0)}</td>`).join('')}
                  <td>${neNumber(row.total)}</td>
                </tr>`).join('')}
              ${(printReport.providerProgressRows || []).length === 0 ? '<tr><td colspan="23" class="empty">यस अवधिमा कुनै कृत्रिम गर्भाधान सेवा अभिलेख भेटिएन।</td></tr>' : ''}
              <tr class="total-row">
                <th colspan="4">जम्मा</th>
                ${['Cow', 'Buffalo', 'Goat', 'Other'].map((type) => `
                  <th>${neNumber((printReport.providerProgressRows || []).reduce((sum, row) => sum + row.animals[type].Local, 0))}</th>
                  <th>${neNumber((printReport.providerProgressRows || []).reduce((sum, row) => sum + row.animals[type].Improved, 0))}</th>
                  <th>${neNumber((printReport.providerProgressRows || []).reduce((sum, row) => sum + row.animals[type].total, 0))}</th>`).join('')}
                ${['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((key) => `<th>${neNumber((printReport.providerProgressRows || []).reduce((sum, row) => sum + (Number(row.semen?.[key]) || 0), 0))}</th>`).join('')}
                <th>${neNumber(printReport.summary?.totalServices || 0)}</th>
              </tr>
            </tbody>
          </table>
          </div>`
        ;

      const todayBs = neDate(new Date());
      printWindow.document.write(`
      <!doctype html>
      <html lang="ne">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title>${escapeHtml(printTitle)}</title>
        <style>
          @page { size: A3 landscape; margin: 8mm; }
          * { box-sizing:border-box; }
          body { font-family:"Kokila","Nirmala UI","Noto Sans Devanagari",serif; color:#111; font-size:12pt; }
          .masthead { display:grid; grid-template-columns:24mm 1fr 24mm; align-items:center; text-align:center; margin-bottom:3mm; }
          .masthead img { width:21mm; height:21mm; object-fit:contain; }
          .masthead h1,.masthead h2,.masthead p { margin:0; line-height:1.45; }
          .masthead h1 { color:#b91c1c; font-size:16pt; }
          .masthead h2 { color:#b91c1c; font-size:13pt; }
          .masthead p { font-size:10pt; }
          .title { text-align:center; text-decoration:underline; font-size:18pt; font-weight:bold; margin:3mm 0 5mm; }
          .meta { display:flex; justify-content:space-between; font-size:11pt; margin:3mm 0; }
          .record-note { display:flex; justify-content:space-between; font-size:11pt; margin:3mm 0; }
          .summary-intro { margin:4mm 0 2mm; font-size:11pt; }
          .table-wrap { width:100%; overflow-x:auto; }
          table { width:100%; border-collapse:collapse; table-layout:fixed; }
          .register { font-size:10pt; }
          .summary { font-size:9.5pt; }
          th,td { border:1px solid #111; padding:2mm 1.5mm; text-align:center; vertical-align:middle; white-space:normal; overflow-wrap:anywhere; line-height:1.35; }
          th { font-weight:bold; }
          .subhead { font-size:8.5pt; }
          .empty { height:12mm; }
          .record-total { text-align:right; margin-top:3mm; font-weight:bold; font-size:11pt; }
          .total-row th { font-weight:bold; }
          .signatures { display:flex; justify-content:space-between; margin:11mm 10mm 0; font-size:11pt; }
          .signatures div { min-width:50mm; }
          @media screen {
            .register { min-width:1450px; }
            .summary { min-width:1350px; }
          }
          @media print {
            .table-wrap { overflow:visible; }
            .register,.summary { width:100%; min-width:0; }
            body { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
          }
        </style>
      </head>
      <body>
        <div class="masthead">
          <img src="${nisanaChapLogo}" alt="निसाना छाप"/>
          <div>
            <h1>फिदिम नगरपालिका</h1>
            <h2>फिदिम नगरकार्यपालिकाको कार्यालय</h2>
            <p>पशुपन्छी तथा मत्स्य विकास शाखा</p>
            <p>फिदिम, पाँचथर, कोशी प्रदेश</p>
          </div>
          <img src="${phidimMunicipalityLogo}" alt="फिदिम नगरपालिका"/>
        </div>
        <div class="title">${escapeHtml(printTitle)}</div>
        <div class="meta">
          <span>अवधि: ${escapeHtml(toNepaliDigits(periodLabel || ''))}</span>
          <span>प्रतिवेदन मिति: ${todayBs}</span>
        </div>
        ${body}
        <div class="signatures">
          <div>तयार गर्ने:<br/><br/>__________________</div>
          <div>प्रमाणित गर्ने:<br/>
            <strong>${escapeHtml(printReport.reportCertifierName || 'नाम प्रणाली सेटिङमा प्रविष्ट गर्नुहोस्')}</strong><br/>
            ${escapeHtml(printReport.reportCertifierPosition || 'पद प्रणाली सेटिङमा प्रविष्ट गर्नुहोस्')}
          </div>
        </div>
      </body>
      </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      const startPrint = () => window.setTimeout(() => {
        printWindow.onafterprint = () => printWindow.close();
        printWindow.print();
      }, 150);
      const logos = [...printWindow.document.querySelectorAll('.masthead img')];
      Promise.all(logos.map((logo) => logo.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
          logo.onload = resolve;
          logo.onerror = resolve;
        }))).then(startPrint);
    } catch (err) {
      printWindow.close();
      setError(err.friendlyMessage || 'नेपाली प्रतिवेदन तयार गर्न सकिएन।');
    }
  };

  return (
    <DashboardLayout
      title="Reports & Export Center"
      breadcrumb={isProvider ? 'सेवा प्रदायक / आफ्नै कृत्रिम गर्भाधान प्रतिवेदन' : 'Super Admin / Municipal Reporting'}
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={printNepaliReport}
            disabled={!report || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-slate-900 rounded-md cursor-pointer disabled:opacity-60"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>नेपाली प्रिन्ट</span>
          </button>
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleDownload('excel')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{exporting === 'excel' ? 'Exporting...' : 'Excel (.xlsx)'}</span>
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-3">
          <Filter className="w-3.5 h-3.5 text-green-700" />
          <span>रिपोर्ट प्रकार र फिल्टर</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-slate-600 mb-1">रिपोर्ट प्रकार</label>
            <select
              value={filters.reportType}
              onChange={(e) => {
                const reportType = e.target.value;
                const isOfficeReport = ['ai-register', 'ward-summary'].includes(reportType);
                setFilters((previous) => ({
                  ...previous,
                  reportType,
                  ...(isOfficeReport ? { startDate: '', endDate: '' } : {}),
                }));
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="daily">दैनिक कृत्रिम गर्भाधान रिपोर्ट</option>
              <option value="monthly">मासिक कृत्रिम गर्भाधान रिपोर्ट</option>
              <option value="annual">वार्षिक कृत्रिम गर्भाधान रिपोर्ट</option>
              <option value="custom">मिति दायरा रिपोर्ट</option>
              <option value="ward">वडा अनुसार रिपोर्ट</option>
              <option value="provider">प्राविधिक अनुसार रिपोर्ट</option>
              <option value="farmer">कृषक अनुसार रिपोर्ट</option>
              <option value="animal">पशु अनुसार रिपोर्ट</option>
              <option value="ai-register">मासिक कृत्रिम गर्भाधान प्रगति रिपोर्टिङ</option>
              <option value="ward-summary">कृत्रिम गर्भाधानको प्रगति विवरण</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">सुरु मिति</label>
            <NepaliDatePicker
              value={filters.startDate}
              onChange={(value) => setFilters({ ...filters, startDate: value, reportType: 'custom' })}
              ariaLabel="Start date in Bikram Sambat"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">अन्त्य मिति</label>
            <NepaliDatePicker
              value={filters.endDate}
              onChange={(value) => setFilters({ ...filters, endDate: value, reportType: 'custom' })}
              ariaLabel="End date in Bikram Sambat"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">वडा नं.</label>
            <select
              value={filters.wardNumber}
              onChange={(e) => setFilters({ ...filters, wardNumber: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">सबै वडा (१-१४)</option>
              {PHIDIM_WARD_OPTIONS.map((w) => (
                <option key={w} value={w}>Ward {w}</option>
              ))}
            </select>
          </div>

          {!isProvider && <div>
            <label className="block text-xs text-slate-600 mb-1">सेवा प्रदायक</label>
            <select
              value={filters.providerId}
              onChange={(e) => setFilters({ ...filters, providerId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">सबै प्रदायक</option>
              {providers.map((p) => (
                <option key={p._id} value={p._id}>{p.fullName}</option>
              ))}
            </select>
          </div>}

          <div>
            <label className="block text-xs text-slate-600 mb-1">पशु किसिम</label>
            <select
              value={filters.animalType}
              onChange={(e) => setFilters({ ...filters, animalType: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">सबै पशु</option>
              <option value="Cow">गाई</option>
              <option value="Buffalo">भैंसी</option>
              <option value="Goat">बाख्रा</option>
              <option value="Other">बंगुर</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">सेवा अवस्था</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">सबै अवस्था</option>
              <option value="Completed">सम्पन्न</option>
              <option value="Follow-up Required">पुनः अनुगमन आवश्यक</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={fetchReport}
              className="w-full py-2 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
            >
              {loading ? 'Generating...' : 'Apply Filters'}
            </button>
          </div>
        </div>
      </div>

      {/* Report Summary */}
      {report && (
        <>
          {filters.reportType !== 'ward-summary' && (
            <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <StatCard
              title="Total Services in Period"
              value={report.summary?.totalServices || 0}
              subtitle={report.periodLabel}
              tone="green"
            />
            <StatCard
              title="Total Farmers Served"
              value={report.summary?.totalFarmersServed || 0}
              subtitle={report.municipalityName}
              tone="sky"
            />
            <StatCard
              title="Total Service Charges"
              value={formatCurrency(report.summary?.totalRevenue || 0)}
              subtitle="Recorded fees"
            />
          </div>

          {/* Breakdown Grids */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">Animal-wise Statistics</h3>
              {report.animalStats?.length === 0 ? (
                <p className="text-xs text-slate-500">No records.</p>
              ) : (
                <div className="space-y-2">
                  {report.animalStats.map((a) => (
                    <div key={a.animalType} className="flex justify-between text-xs">
                      <span className="text-slate-700">{a.animalType}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900">{a.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">Ward-wise Statistics</h3>
              {report.wardStats?.length === 0 ? (
                <p className="text-xs text-slate-500">No records.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {report.wardStats.map((w) => (
                    <div key={w.ward} className="flex justify-between text-xs">
                      <span className="text-slate-700">{w.ward}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900">{w.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">Provider-wise Statistics</h3>
              {report.providerStats?.length === 0 ? (
                <p className="text-xs text-slate-500">No records.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {report.providerStats.map((p) => (
                    <div key={p.providerName} className="flex justify-between text-xs">
                      <span className="text-slate-700 truncate pr-2">{p.providerName}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900">{p.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
            </>
          )}

          {filters.reportType === 'ward-summary' ? (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">कृत्रिम गर्भाधानको प्रगति विवरण</h3>
                <p className="mt-1 text-xs text-slate-500">प्राविधिक अनुसार संकलित सेवा विवरण — {formatBsDate(new Date(), 'MMMM YYYY')}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-center text-sm">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th rowSpan={3} className="border border-slate-300 p-3">क्रं.स.</th>
                      <th rowSpan={3} className="border border-slate-300 p-3">इन्सेमिनेटरको नाम</th>
                      <th rowSpan={3} className="border border-slate-300 p-3">ठेगाना</th>
                      <th rowSpan={3} className="border border-slate-300 p-3">इजाजतपत्र नम्बर</th>
                      <th colSpan={12} className="border border-slate-300 p-3">कृत्रिम गर्भाधान संख्या</th>
                      <th colSpan={6} className="border border-slate-300 p-2">प्रयोग गरिएको सिमेन</th>
                      <th rowSpan={3} className="border border-slate-300 p-2">कुल जम्मा</th>
                    </tr>
                    <tr>
                      <th colSpan={3} className="border border-slate-300 p-3">गाई</th>
                      <th colSpan={3} className="border border-slate-300 p-3">भैंसी</th>
                      <th colSpan={3} className="border border-slate-300 p-3">बाख्रा</th>
                      <th colSpan={3} className="border border-slate-300 p-3">बंगुर</th>
                      {['जर्सी', 'होलस्टिन', 'मुर्रा', 'गिर', 'साहिवाल', 'बोयर'].map((name) => (
                        <th key={name} rowSpan={2} className="border border-slate-300 p-3">{name}</th>
                      ))}
                    </tr>
                    <tr>
                      {Array.from({ length: 4 }, (_, index) => (
                        <Fragment key={`animal-subhead-${index}`}>
                          <th className="border border-slate-300 p-2">स्थानीय</th>
                          <th className="border border-slate-300 p-2">उन्नत</th>
                          <th className="border border-slate-300 p-2">जम्मा</th>
                        </Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(report.providerProgressRows || []).map((row, index) => (
                      <tr key={row.providerName} className="hover:bg-slate-50">
                        <td className="border border-slate-300 p-3">{toNepaliDigits(index + 1)}</td>
                        <td className="border border-slate-300 p-3">{row.providerName}</td>
                        <td className="border border-slate-300 p-3">{row.providerAddress || '—'}</td>
                        <td className="border border-slate-300 p-3">{row.providerLicenseNumber || '—'}</td>
                        {['Cow', 'Buffalo', 'Goat', 'Other'].map((type) => (
                          <Fragment key={`${row.providerName}-${type}`}>
                            <td className="border border-slate-300 p-3">{toNepaliDigits(row.animals[type].Local)}</td>
                            <td className="border border-slate-300 p-3">{toNepaliDigits(row.animals[type].Improved)}</td>
                            <td className="border border-slate-300 p-3">{toNepaliDigits(row.animals[type].total)}</td>
                          </Fragment>
                        ))}
                        {['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((semen) => (
                          <td key={`${row.providerName}-${semen}`} className="border border-slate-300 p-3">
                            {toNepaliDigits(row.semen?.[semen] ?? 0)}
                          </td>
                        ))}
                        <td className="border border-slate-300 p-3 font-semibold">{toNepaliDigits(row.total)}</td>
                      </tr>
                    ))}
                    {(report.providerProgressRows || []).length === 0 && (
                      <tr><td colSpan={23} className="border border-slate-300 p-8">यस अवधिमा सेवा अभिलेख भेटिएन।</td></tr>
                    )}
                    <tr className="bg-slate-50 font-semibold">
                      <td colSpan={4} className="border border-slate-300 p-2">जम्मा</td>
                      {['Cow', 'Buffalo', 'Goat', 'Other'].map((type) => (
                        <Fragment key={`total-${type}`}>
                          <td className="border border-slate-300 p-3">{toNepaliDigits((report.providerProgressRows || []).reduce((sum, row) => sum + row.animals[type].Local, 0))}</td>
                          <td className="border border-slate-300 p-3">{toNepaliDigits((report.providerProgressRows || []).reduce((sum, row) => sum + row.animals[type].Improved, 0))}</td>
                          <td className="border border-slate-300 p-3">{toNepaliDigits((report.providerProgressRows || []).reduce((sum, row) => sum + row.animals[type].total, 0))}</td>
                        </Fragment>
                      ))}
                      {['Jersey', 'Holstein', 'Murrah', 'Gir', 'Sahiwal', 'Boer'].map((semen) => (
                        <td key={`total-${semen}`} className="border border-slate-300 p-2">
                          {toNepaliDigits((report.providerProgressRows || []).reduce((sum, row) => sum + (Number(row.semen?.[semen]) || 0), 0))}
                        </td>
                      ))}
                      <td className="border border-slate-300 p-2">{toNepaliDigits(report.summary?.totalServices || 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
          /* Detailed Records Table */
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{report.reportTitle}</h3>
              <span className="text-xs text-slate-500 tabular-nums">{report.records?.length || 0} records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-[1400px] w-full table-fixed text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-600">
                    <th className="py-3 px-4">क्रं.स.</th>
                    <th className="py-3 px-4">कृषकको नाम</th>
                    <th className="py-3 px-4">वडा</th>
                    <th className="py-3 px-4">ठाउँको नाम</th>
                    <th className="py-3 px-4">Service ID</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Animal</th>
                    <th className="py-3 px-4">Age / Lactation</th>
                    <th className="py-3 px-4">Probable Repeat</th>
                    <th className="py-3 px-4">Calving Date</th>
                    <th className="py-3 px-4">Semen Breed</th>
                    <th className="py-3 px-4">Provider</th>
                    <th className="py-3 px-4 text-right">Charge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm [&_td]:whitespace-normal [&_td]:break-words">
                  {report.records?.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-10 text-center text-slate-500">
                        No AI service records matched your report criteria.
                      </td>
                    </tr>
                  ) : (
                    report.records.map((r, index) => (
                      <tr key={r._id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono-tabular">{toNepaliDigits(index + 1)}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{r.farmerName}</td>
                        <td className="py-3 px-4 tabular-nums">{toNepaliDigits(r.farmerWard)}</td>
                        <td className="py-3 px-4">{r.farmerAddress || '—'}</td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-900">{r.serviceId}</td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-600">{formatDate(r.serviceDate)}</td>
                        <td className="py-3 px-4">{getAnimalName(r.animalType)} ({r.animalTagNumber})</td>
                        <td className="py-3 px-4">{r.animalAgeLactation || '—'}</td>
                        <td className="py-3 px-4">{formatDate(r.probableRepeatDate)}</td>
                        <td className="py-3 px-4">{formatDate(r.calvingDate)}</td>
                        <td className="py-3 px-4">{r.semenBreed}</td>
                        <td className="py-3 px-4">{r.providerName}</td>
                        <td className="py-3 px-4 text-right font-mono-tabular">{formatCurrency(r.serviceCharge)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
