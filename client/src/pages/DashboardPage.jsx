import { useQuery } from '@tanstack/react-query';
import { Play, DollarSign, Hash, Wrench, Users, TrendingUp } from 'lucide-react';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { Loading, StatusBadge, KpiCard } from '@/components/ui';
import { useNavigate } from 'react-router-dom';

function StationCard({ station }) {
  const navigate = useNavigate();
  const isOccupied = station.status === 'Occupied';
  const mins = Math.round(station.minutes_remaining ?? 0);

  const timerColor = mins > 10 ? 'text-accent-green' : mins > 0 ? 'text-brand' : 'text-accent-red';
  const timerText = mins > 0 ? `${mins} min left` : '⏰ OVERTIME';

  return (
    <div
      onClick={() => navigate(isOccupied ? '/sessions' : '/sessions')}
      className={`bg-surface-panel border rounded-xl p-3.5 cursor-pointer hover:border-border-glow transition-all relative ${
        isOccupied ? 'border-accent-teal/30 station-occupied' : 'border-border'
      }`}
    >
      <div className={`absolute top-2.5 right-2.5 w-2 h-2 rounded-full ${
        isOccupied ? 'bg-accent-teal shadow-[0_0_6px_#00D4FF] animate-pulse' : 'bg-accent-green shadow-[0_0_6px_#00E676]'
      }`} />
      <div className="font-display font-semibold text-[11px] tracking-widest text-slate-400 mb-1">{station.name}</div>
      <div className={`font-bold text-[11px] uppercase tracking-wide ${isOccupied ? 'text-accent-teal' : 'text-accent-green'}`}>
        {isOccupied ? '● OCCUPIED' : '○ AVAILABLE'}
      </div>
      {isOccupied ? (
        <>
          <div className="mt-2 text-white text-xs font-medium truncate">{station.client_name}</div>
          <div className={`font-mono text-[11px] mt-0.5 ${timerColor}`}>{timerText}</div>
        </>
      ) : (
        <div className="text-slate-600 text-[11px] mt-2">{station.console || ''}</div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard').then((r) => r.data),
    refetchInterval: 30_000,
  });

  if (isLoading) return <Loading />;

  const k = data?.kpis ?? {};

  const kpis = [
    { label: 'Active Sessions',  value: k.active_sessions  ?? 0,              icon: Play,       color: '#00D4FF' },
    { label: 'Today Revenue',    value: fmt.currency(k.today_revenue),         icon: DollarSign, color: '#00E676' },
    { label: 'Today Sessions',   value: k.today_sessions   ?? 0,              icon: Hash,       color: '#F5A623' },
    { label: 'Month Revenue',    value: fmt.currency(k.month_revenue),         icon: TrendingUp, color: '#00D4FF' },
    { label: 'Maintenance Open', value: k.open_maintenance ?? 0,              icon: Wrench,     color: '#FF3D5A' },
    { label: 'Total Clients',    value: k.total_clients    ?? 0,              icon: Users,      color: '#A855F7' },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => <KpiCard key={kpi.label} {...kpi} />)}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Stations */}
        <div className="xl:col-span-3 card">
          <div className="card-header">
            <h2 className="card-title">🖥 Station Status</h2>
            <span className="text-[11px] text-slate-500">Click to go to Sessions</span>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
            {(data?.stations ?? []).map((s) => <StationCard key={s.id} station={s} />)}
          </div>
        </div>

        {/* Recent sessions */}
        <div className="xl:col-span-2 card">
          <div className="card-header">
            <h2 className="card-title">📋 Today's Sessions</h2>
          </div>
          <div className="divide-y divide-border/50 max-h-96 overflow-y-auto">
            {!(data?.recent_sessions?.length) ? (
              <div className="text-center py-8 text-slate-600 text-sm">No sessions today</div>
            ) : data.recent_sessions.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-hover/50 transition-colors">
                <span className="font-mono text-xs text-slate-500">#{s.id}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{s.client_name}</div>
                  <div className="text-[11px] text-slate-500">{s.station_name} · {s.mode} · {s.duration_min}min</div>
                </div>
                <StatusBadge value={s.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
