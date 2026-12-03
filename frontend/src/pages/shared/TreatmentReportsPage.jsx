import { FileSpreadsheet, Filter, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import NepaliDatePicker from '../../components/NepaliDatePicker.jsx';
import api from '../../services/api.js';
import nisanaChapLogo from '../../assets/images/NisanaChap.webp';
import phidimMunicipalityLogo from '../../assets/images/Phidim Municipality Logo optimized.jpg';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';
import { formatBsDate, toNepaliDigits } from '../../utils/nepaliDate.js';

const animalNames = {
  Goat: 'बाख्रा',
  Cow: 'गाई',
  Buffalo: 'भैंसी',
  Pig: 'बंगुर',
  Dog: 'कुकुर',
  Chicken: 'कुखुरा',
};

export default function TreatmentReportsPage({ providerMode = false }) {
  const [filters, setFilters] = useState({ startDate: '', endDate: '', wardNumber: '', animalType: '', providerId: '' });
  const [providers, setProviders] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (providerMode) return;
    api.get('/providers?limit=100')
      .then(({ data }) => setProviders(data.data || []))
      .catch((requestError) => setError(requestError.friendlyMessage || 'सेवा प्रदायक सूची लोड गर्न सकिएन।'));
  }, [providerMode]);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    return params.toString();
  }, [filters]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/reports/treatments?${buildQuery()}`);
      setReport(data);
    } catch (requestError) {
      setReport(null);
      setError(requestError.friendlyMessage || 'उपचार प्रतिवेदन तयार गर्न सकिएन।');
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const downloadExcel = async () => {
    setExporting(true);
    setError('');
    try {
      const { data } = await api.get(`/reports/treatments/export/excel?${buildQuery()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'phidim-treatment-report.xlsx';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(requestError.friendlyMessage || 'Excel प्रतिवेदन डाउनलोड गर्न सकिएन।');
    } finally {
      setExporting(false);
    }
  };

  const printReport = () => {
    if (!report) return;
    const printWindow = window.open('', '_blank', 'width=1200,height=800');
    if (!printWindow) {
      setError('प्रिन्ट विन्डो खोल्न अनुमति दिनुहोस्।');
      return;
    }
    const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character]));
    const rows = report.records.map((record, index) => `
      <tr>
        <td>${toNepaliDigits(index + 1)}</td>
        <td>${toNepaliDigits(record.farmerWard)}</td>
        <td>${escape(record.farmerName)}</td>
        <td>${escape(record.farmerAddress)}</td>
        <td>${toNepaliDigits(escape(record.farmerPhone))}</td>
        <td>${animalNames[record.animalType] || escape(record.animalType)}</td>
        <td>${escape(record.animalDetail)}</td>
        <td>${escape(record.problem)}</td>
        <td class="treatment">${escape(record.treatment)}</td>
        <td>${toNepaliDigits(formatBsDate(record.serviceDate) || '-')}</td>
        <td>${escape(record.providerName)}</td>
      </tr>`).join('');
    printWindow.document.write(`<!doctype html>
      <html lang="ne"><head><meta charset="utf-8"/><title>${escape(report.reportTitle)}</title>
      <style>
        @page{size:A3 landscape;margin:9mm}*{box-sizing:border-box}
        body{font-family:"Noto Sans Devanagari","Nirmala UI",sans-serif;color:#111;font-size:10pt}
        .masthead{display:grid;grid-template-columns:24mm 1fr 24mm;align-items:center;text-align:center;margin-bottom:4mm}
        .masthead img{width:21mm;height:21mm;object-fit:contain}
        h1,h2,p{margin:0;line-height:1.45}h1{font-size:16pt}h2{font-size:13pt}
        .title{text-align:center;font-size:16pt;font-weight:bold;margin:3mm 0}
        .meta{display:flex;justify-content:space-between;font-size:10pt;margin-bottom:3mm}
        table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9pt}
        th,td{border:1px solid #222;padding:2mm 1.4mm;text-align:center;vertical-align:middle;overflow-wrap:anywhere}
        th{background:#e2e8f0}.treatment{text-align:left}
        .empty{text-align:center;padding:8mm}.signatures{display:flex;justify-content:space-between;margin:14mm 12mm 0;font-size:10pt}
        @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head><body>
      <div class="masthead">
        <img src="${nisanaChapLogo}" alt="निसाना छाप"/>
        <div><h1>फिदिम नगरपालिका</h1><h2>फिदिम नगरकार्यपालिकाको कार्यालय</h2><p>पशुपन्छी तथा मत्स्य विकास शाखा</p><p>फिदिम, पाँचथर, कोशी प्रदेश</p></div>
        <img src="${phidimMunicipalityLogo}" alt="फिदिम नगरपालिका"/>
      </div>
      <div class="title">${escape(report.reportTitle)}</div>
      <div class="meta"><span>अवधि: ${escape(report.periodLabel)}</span><span>जम्मा उपचार: ${toNepaliDigits(report.summary.totalTreatments)}</span><span>प्रतिवेदन मिति: ${toNepaliDigits(formatBsDate(new Date()))}</span></div>
      <table><thead><tr>
        <th>क्रं.स.</th><th>वडा</th><th>किसानको नाम</th><th>किसानको ठेगाना</th><th>सम्पर्क</th>
        <th>पशु किसिम</th><th>पशुको विवरण</th><th>समस्या</th><th>उपचार</th><th>मिति</th><th>प्राविधिक</th>
      </tr></thead><tbody>
      ${rows || '<tr><td class="empty" colspan="11">यस अवधिमा उपचार अभिलेख भेटिएन।</td></tr>'}
      </tbody></table>
      <div class="signatures"><div>तयार गर्ने:<br/><br/>__________________</div><div>प्रमाणित गर्ने:<br/><br/>__________________</div></div>
      </body></html>`);
    printWindow.document.close();
    const images = [...printWindow.document.images];
    Promise.all(images.map((image) => image.complete
      ? Promise.resolve()
      : new Promise((resolve) => {
        image.onload = resolve;
        image.onerror = resolve;
      }))).then(() => {
      printWindow.focus();
      printWindow.print();
    });
  };

  return (
    <DashboardLayout
      title="पशु उपचार प्रतिवेदन"
      breadcrumb={providerMode ? 'सेवा प्रदायक / आफ्नै उपचार अभिलेख' : 'सुपर एडमिन / पशु उपचार प्रतिवेदन'}
      action={
        <div className="flex items-center gap-2">
          <button type="button" disabled={!report} onClick={printReport} className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-2 text-xs font-medium text-white disabled:opacity-50">
            <Printer className="h-3.5 w-3.5" /> प्रिन्ट
          </button>
          <button type="button" disabled={!report || exporting} onClick={downloadExcel} className="inline-flex items-center gap-1.5 rounded-md bg-green-700 px-3 py-2 text-xs font-medium text-white disabled:opacity-50">
            <FileSpreadsheet className="h-3.5 w-3.5" /> {exporting ? 'तयार हुँदैछ...' : 'Excel'}
          </button>
        </div>
      }
    >
      {error && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</div>}
      <div className="mb-5 rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-800"><Filter className="h-4 w-4 text-teal-700" /> प्रतिवेदन फिल्टर</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div><label className="mb-1 block text-xs text-slate-600">सुरु मिति</label><NepaliDatePicker value={filters.startDate} onChange={(value) => setFilters((previous) => ({ ...previous, startDate: value }))} ariaLabel="उपचार प्रतिवेदन सुरु मिति" /></div>
          <div><label className="mb-1 block text-xs text-slate-600">अन्त्य मिति</label><NepaliDatePicker value={filters.endDate} onChange={(value) => setFilters((previous) => ({ ...previous, endDate: value }))} ariaLabel="उपचार प्रतिवेदन अन्त्य मिति" /></div>
          <div><label className="mb-1 block text-xs text-slate-600">वडा</label><select value={filters.wardNumber} onChange={(event) => setFilters((previous) => ({ ...previous, wardNumber: event.target.value }))} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">सबै वडा</option>{PHIDIM_WARD_OPTIONS.map((ward) => <option key={ward} value={ward}>वडा {ward}</option>)}</select></div>
          <div><label className="mb-1 block text-xs text-slate-600">पशु किसिम</label><select value={filters.animalType} onChange={(event) => setFilters((previous) => ({ ...previous, animalType: event.target.value }))} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">सबै पशु</option>{Object.entries(animalNames).map(([type, name]) => <option key={type} value={type}>{name}</option>)}</select></div>
          {!providerMode && <div><label className="mb-1 block text-xs text-slate-600">सेवा प्रदायक</label><select value={filters.providerId} onChange={(event) => setFilters((previous) => ({ ...previous, providerId: event.target.value }))} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">सबै प्रदायक</option>{providers.map((provider) => <option key={provider._id} value={provider._id}>{provider.fullName}</option>)}</select></div>}
          <button type="button" onClick={loadReport} disabled={loading} className="self-end rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{loading ? 'तयार हुँदैछ...' : 'प्रतिवेदन देखाउनुहोस्'}</button>
        </div>
      </div>

      {report && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">{report.reportTitle}</h2>
            <p className="mt-1 text-xs text-slate-500">अवधि: {report.periodLabel} · जम्मा अभिलेख: {toNepaliDigits(report.summary.totalTreatments)}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] border-collapse text-center text-sm">
              <thead className="bg-slate-50 text-slate-700"><tr>
                {['क्रं.स.', 'वडा', 'किसानको नाम', 'किसानको ठेगाना', 'सम्पर्क', 'पशु किसिम', 'पशुको विवरण', 'समस्या', 'उपचार', 'मिति', 'प्राविधिक'].map((heading) => <th key={heading} className="border border-slate-300 px-3 py-3">{heading}</th>)}
              </tr></thead>
              <tbody>
                {report.records.map((record, index) => <tr key={record._id} className="hover:bg-slate-50">
                  <td className="border border-slate-300 px-3 py-3">{toNepaliDigits(index + 1)}</td>
                  <td className="border border-slate-300 px-3 py-3">{toNepaliDigits(record.farmerWard)}</td>
                  <td className="border border-slate-300 px-3 py-3">{record.farmerName}</td>
                  <td className="border border-slate-300 px-3 py-3">{record.farmerAddress}</td>
                  <td className="border border-slate-300 px-3 py-3">{toNepaliDigits(record.farmerPhone)}</td>
                  <td className="border border-slate-300 px-3 py-3">{animalNames[record.animalType] || record.animalType}</td>
                  <td className="border border-slate-300 px-3 py-3">{record.animalDetail}</td>
                  <td className="border border-slate-300 px-3 py-3">{record.problem}</td>
                  <td className="min-w-60 border border-slate-300 px-3 py-3 text-left">{record.treatment}</td>
                  <td className="border border-slate-300 px-3 py-3">{toNepaliDigits(formatBsDate(record.serviceDate) || '-')}</td>
                  <td className="border border-slate-300 px-3 py-3">{record.providerName}</td>
                </tr>)}
                {!report.records.length && <tr><td colSpan={11} className="border border-slate-300 p-8 text-slate-500">यस अवधिमा उपचार अभिलेख भेटिएन।</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
