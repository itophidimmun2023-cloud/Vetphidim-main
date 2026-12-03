import { useEffect, useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDateTime } from '../../utils/formatters.js';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get('/audit-logs?limit=100');
        setLogs(res.data.data || []);
      } catch {
        setLogs([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const columns = [
    { key: 'createdAt', label: 'Timestamp', mono: true, render: (r) => formatDateTime(r.createdAt) },
    { key: 'actorName', label: 'Actor', render: (r) => <span className="font-medium text-slate-900">{r.actorName}</span> },
    { key: 'actorRole', label: 'Role' },
    { key: 'action', label: 'Action', mono: true },
    { key: 'resourceType', label: 'Resource' },
    { key: 'details', label: 'Details' },
  ];

  return (
    <DashboardLayout
      title="Audit Logs"
      breadcrumb="Super Admin / Security & Activity Trail"
    >
      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        searchPlaceholder="Search action, actor, resource..."
        emptyTitle="No Audit Logs Yet"
        emptyMessage="System mutations and administrative actions are automatically recorded here."
      />
    </DashboardLayout>
  );
}
