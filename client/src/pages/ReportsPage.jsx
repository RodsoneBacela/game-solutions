import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { DataTable, Loading, PageHeader, Modal, FormField, Select, StatusBadge } from '@/components/ui';

export default function ReportsPage() {
  const [tab, setTab] = useState('monthly');
  const [mFilters, setMFilters] = useState({ start_date: '', end_date: '' });
  const [mApplied, setMApplied] = useState({});
  const [dDate, setDDate] = useState(new Date().toISOString().slice(0, 10));

  const { data: monthly, isLoading: mLoading } = useQuery({
    queryKey: ['report-monthly', mApplied],
    queryFn: () => api.get('/reports/monthly', { params: mApplied }).then((r) => r.data),
    enabled: tab === 'monthly',
  });

  const { data: daily, isLoading: dLoading } = useQuery({
    queryKey: ['report-daily', dDate],
    queryFn: () => api.get('/reports/daily', { params: { date: dDate } }).then((r) => r.data),
    enabled: tab === 'daily',
  });

  const sessionCols = [
    { key: 'id', label: '#', render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'client_name', label: 'Client' },
    { key: 'station_name', label: 'Station', render: (r) => <span className="text-slate-400">{r.station_name}</span> },
    { key: 'started_at', label: 'Start', render: (r) => <span className="font-mono text-xs">{fmt.time(r.started_at)}</span> },
    { key: 'duration_min', label: 'Duration', render: (r) => `${r.duration_min} min` },
    { key: 'total_amount', label: 'Amount', render: (r) => <span className="font-mono text-xs text-accent-green">{fmt.currency(r.total_amount)}</span> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex gap-1 bg-surface-card border border-border rounded-xl p-1 w-fit">
        {['monthly','daily'].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-display font-bold tracking-wide transition-all ${tab === t ? 'bg-brand text-black' : 'text-slate-400 hover:text-white'}`}>
            {t === 'monthly' ? 'Monthly' : 'Daily'}
          </button>
        ))}
      </div>

      {tab === 'monthly' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-3 items-end">
            {['start_date','end_date'].map((id) => (
              <div key={id}>
                <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">{id === 'start_date' ? 'From' : 'To'}</div>
                <input type="date" className="form-input" value={mFilters[id]} onChange={(e) => setMFilters({ ...mFilters, [id]: e.target.value })} />
              </div>
            ))}
            <button className="btn-ghost self-end" onClick={() => setMApplied({ ...mFilters })}>Apply</button>
          </div>

          {mLoading ? <Loading /> : (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              <div className="xl:col-span-2 card">
                <div className="card-header"><h2 className="card-title">Monthly Revenue</h2></div>
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead><tr><th>Month</th><th>Payments</th><th>Revenue</th></tr></thead>
                    <tbody>
                      {monthly?.monthly?.map((r) => (
                        <tr key={r.month}>
                          <td className="font-medium">{r.month_name}</td>
                          <td className="font-mono">{r.total_payments}</td>
                          <td className="font-mono text-accent-green">{fmt.currency(r.total_revenue)}</td>
                        </tr>
                      )) || <tr><td colSpan={3} className="text-center py-8 text-slate-600">No data</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card">
                <div className="card-header"><h2 className="card-title">Payment Methods</h2></div>
                <div className="p-4 space-y-3">
                  {monthly?.methods?.map((m) => (
                    <div key={m.method} className="flex items-center gap-3">
                      <StatusBadge value={m.method} />
                      <div className="flex-1">
                        <div className="font-mono text-accent-green text-sm font-semibold">{fmt.currency(m.total)}</div>
                        <div className="text-[11px] text-slate-500">{m.qty} transactions</div>
                      </div>
                    </div>
                  )) || <div className="text-slate-600 text-sm text-center py-4">No data</div>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'daily' && (
        <div className="space-y-5">
          <div className="flex gap-3 items-end">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">Date</div>
              <input type="date" className="form-input" value={dDate} onChange={(e) => setDDate(e.target.value)} />
            </div>
          </div>

          {dLoading ? <Loading /> : daily && (
            <>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Sessions', value: daily.kpis?.sessions_count || 0, color: 'text-accent-teal' },
                  { label: 'Billed', value: fmt.currency(daily.kpis?.billed), color: 'text-brand' },
                  { label: 'Collected', value: fmt.currency(daily.kpis?.collected), color: 'text-accent-green' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="card p-4 text-center">
                    <div className="text-[11px] uppercase tracking-widest text-slate-500 mb-1 font-display">{label}</div>
                    <div className={`font-mono font-bold text-xl ${color}`}>{value}</div>
                  </div>
                ))}
              </div>
              <div className="card">
                <div className="card-header"><h2 className="card-title">Sessions — {fmt.date(dDate + 'T12:00:00')}</h2></div>
                <DataTable columns={sessionCols} data={daily.sessions} loading={false} emptyMessage="No sessions on this date" />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── STATIONS ─────────────────────────────────────────────────────────────────
