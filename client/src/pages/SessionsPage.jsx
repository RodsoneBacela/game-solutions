import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { DataTable, StatusBadge, PageHeader } from '@/components/ui';
import { NewSessionModal, CloseSessionModal, ExtendSessionModal } from '@/components/modals/SessionModals';
import PaymentModal from '@/components/modals/PaymentModal';

export default function SessionsPage() {
  const [filters, setFilters] = useState({ status: '', start_date: '', end_date: '' });
  const [applied, setApplied]   = useState(filters);
  const [newOpen, setNewOpen]   = useState(false);
  const [closeTarget, setCloseTarget] = useState(null);
  const [extendTarget, setExtendTarget] = useState(null);
  const [payTarget, setPayTarget] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['sessions', applied],
    queryFn: () => api.get('/sessions', { params: { ...applied, limit: 100 } }).then((r) => r.data),
  });

  const columns = [
    { key: 'id', label: '#', render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'client_name', label: 'Client', render: (r) => <span className="font-medium">{r.client_name}</span> },
    { key: 'station_name', label: 'Station', render: (r) => <span className="text-slate-400">{r.station_name}</span> },
    { key: 'mode', label: 'Mode', render: (r) => <StatusBadge value={r.mode} /> },
    { key: 'started_at', label: 'Start', render: (r) => <span className="font-mono text-xs">{fmt.time(r.started_at)}</span> },
    { key: 'expected_end_at', label: 'End', render: (r) => <span className="font-mono text-xs">{fmt.time(r.expected_end_at)}</span> },
    { key: 'duration_min', label: 'Duration', render: (r) => `${r.duration_min} min` },
    { key: 'total_amount', label: 'Amount', render: (r) => <span className="font-mono text-accent-green text-xs">{fmt.currency(r.total_amount)}</span> },
    { key: 'payment_status', label: 'Payment', render: (r) => <StatusBadge value={r.payment_status} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: '_actions', label: '',
      render: (r) => r.status === 'Active' ? (
        <div className="flex gap-1.5">
          <button className="btn-ghost btn-sm" onClick={() => setExtendTarget(r)}>Extend</button>
          <button className="btn-green btn-sm" onClick={() => setPayTarget(r)}>Pay</button>
          <button className="btn-danger btn-sm" onClick={() => setCloseTarget(r)}>Close</button>
        </div>
      ) : null,
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader>
        <div className="flex flex-wrap gap-3 flex-1">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">Status</div>
            <select className="form-input min-w-[140px]" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">All</option>
              {['Active','Closed','Paused','Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">From</div>
            <input type="date" className="form-input" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })} />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">To</div>
            <input type="date" className="form-input" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })} />
          </div>
          <div className="self-end">
            <button className="btn-ghost" onClick={() => setApplied(filters)}>Search</button>
          </div>
        </div>
        <button className="btn-primary self-end" onClick={() => setNewOpen(true)}>+ New Session</button>
      </PageHeader>

      <div className="card">
        <DataTable columns={columns} data={data?.data} loading={isLoading} emptyMessage="No sessions found" />
      </div>

      <NewSessionModal open={newOpen} onClose={() => setNewOpen(false)} />
      <CloseSessionModal session={closeTarget} onClose={() => setCloseTarget(null)} />
      <ExtendSessionModal session={extendTarget} onClose={() => setExtendTarget(null)} />
      <PaymentModal session={payTarget} onClose={() => setPayTarget(null)} />
    </div>
  );
}
