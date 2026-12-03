import { useEffect, useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDate, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function MyServiceHistoryPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get('/ai-services?limit=100');
        setRecords(res.data.data || []);
      } catch {
        setRecords([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const columns = [
    { key: 'serviceId', label: 'Service ID', mono: true },
    { key: 'serviceDate', label: 'Date', mono: true, render: (r) => formatDate(r.serviceDate) },
    { key: 'animalType', label: 'Animal', render: (r) => `${r.animalType} (${r.animalTagNumber})` },
    { key: 'animalAgeLactation', label: 'Age / Lactation', render: (r) => r.animalAgeLactation || '—' },
    { key: 'probableRepeatDate', label: 'Probable Repeat', render: (r) => formatDate(r.probableRepeatDate) },
    { key: 'calvingDate', label: 'Calving Date', render: (r) => formatDate(r.calvingDate) },
    { key: 'semenBreed', label: 'Semen Breed' },
    { key: 'providerName', label: 'Technician' },
    { key: 'serviceLocation', label: 'Location' },
    { key: 'serviceCharge', label: 'Fee', align: 'right', mono: true, render: (r) => formatCurrency(r.serviceCharge) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <span className={`text-xs ${STATUS_TEXT_STYLES[r.status]}`}>{r.status}</span>,
    },
  ];

  return (
    <DashboardLayout
      title="My Livestock AI History"
      breadcrumb="Farmer Portal / Service History"
    >
      <DataTable
        columns={columns}
        data={records}
        loading={loading}
        searchPlaceholder="Search Service ID, animal tag, technician..."
        emptyTitle="No AI Service History Yet"
        emptyMessage="Completed artificial insemination records for your animals will appear here."
      />
    </DashboardLayout>
  );
}
