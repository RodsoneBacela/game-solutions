import { useEffect, useState, forwardRef } from 'react';
import { X } from 'lucide-react';

// ── Clock ────────────────────────────────────────────────────────────────────
export function Clock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('pt-MZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="font-mono text-accent-teal text-xl font-semibold text-center tracking-widest drop-shadow-[0_0_10px_rgba(0,212,255,0.4)]">
      {time}
    </div>
  );
}

// ── StatusBadge ──────────────────────────────────────────────────────────────
const STATUS_CLASSES = {
  Active:           'bg-accent-teal/15   text-accent-teal   border-accent-teal/30',
  Closed:           'bg-slate-700/50     text-slate-400     border-slate-700',
  Paused:           'bg-brand/15         text-brand         border-brand/30',
  Cancelled:        'bg-slate-700/50     text-slate-500     border-slate-700',
  Paid:             'bg-accent-green/15  text-accent-green  border-accent-green/30',
  Unpaid:           'bg-accent-red/15    text-accent-red    border-accent-red/30',
  Partial:          'bg-brand/15         text-brand         border-brand/30',
  Open:             'bg-accent-red/15    text-accent-red    border-accent-red/30',
  'In Progress':    'bg-brand/15         text-brand         border-brand/30',
  'Waiting Parts':  'bg-purple-500/15    text-purple-400    border-purple-500/30',
  Income:           'bg-accent-green/15  text-accent-green  border-accent-green/30',
  Expense:          'bg-accent-red/15    text-accent-red    border-accent-red/30',
  'In Use':         'bg-accent-teal/15   text-accent-teal   border-accent-teal/30',
  New:              'bg-accent-green/15  text-accent-green  border-accent-green/30',
  Damaged:          'bg-accent-red/15    text-accent-red    border-accent-red/30',
  'In Maintenance': 'bg-brand/15         text-brand         border-brand/30',
  Retired:          'bg-slate-700/50     text-slate-500     border-slate-700',
  admin:            'bg-brand/15         text-brand         border-brand/30',
  user:             'bg-accent-teal/15   text-accent-teal   border-accent-teal/30',
  MPESA:            'bg-brand/15         text-brand         border-brand/30',
  EMOLA:            'bg-purple-500/15    text-purple-400    border-purple-500/30',
  Cash:             'bg-accent-green/15  text-accent-green  border-accent-green/30',
  Solo:             'bg-accent-teal/15   text-accent-teal   border-accent-teal/30',
  Accompanied:      'bg-brand/15         text-brand         border-brand/30',
  Tournament:       'bg-purple-500/15    text-purple-400    border-purple-500/30',
  Available:        'bg-accent-green/15  text-accent-green  border-accent-green/30',
  Occupied:         'bg-accent-teal/15   text-accent-teal   border-accent-teal/30',
};

export function StatusBadge({ value }) {
  const cls = STATUS_CLASSES[value] || 'bg-slate-700/50 text-slate-400 border-slate-700';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border font-display ${cls}`}>
      {value || '—'}
    </span>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────
export function Spinner({ className = 'w-5 h-5' }) {
  return (
    <div className={`border-2 border-accent-teal/30 border-t-accent-teal rounded-full animate-spin ${className}`} />
  );
}

// ── Loading ───────────────────────────────────────────────────────────────────
export function Loading() {
  return (
    <div className="flex items-center justify-center gap-3 text-slate-500 py-16">
      <Spinner /> <span className="text-sm">Loading...</span>
    </div>
  );
}

// ── EmptyState ────────────────────────────────────────────────────────────────
export function EmptyState({ message = 'No records found', icon = '◈' }) {
  return (
    <div className="text-center py-16 text-slate-600">
      <div className="text-4xl mb-3 opacity-30">{icon}</div>
      <div className="text-sm">{message}</div>
    </div>
  );
}

// ── PageHeader ────────────────────────────────────────────────────────────────
export function PageHeader({ children }) {
  return (
    <div className="flex flex-wrap items-end gap-3 mb-5">
      {children}
    </div>
  );
}

// ── FilterInput ───────────────────────────────────────────────────────────────
export function FilterInput({ label, children }) {
  return (
    <div>
      {label && <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">{label}</div>}
      {children}
    </div>
  );
}

// ── DataTable ─────────────────────────────────────────────────────────────────
export function DataTable({ columns, data, loading, emptyMessage }) {
  if (loading) return <Loading />;
  if (!data?.length) return <EmptyState message={emptyMessage} />;
  return (
    <div className="overflow-x-auto">
      <table className="data-table w-full">
        <thead>
          <tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={row.id ?? i}>
              {columns.map((c) => (
                <td key={c.key} className={c.className}>
                  {c.render ? c.render(row) : (row[c.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, size = 'md' }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    if (open) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`bg-surface-card border border-border-glow rounded-2xl w-full ${sizes[size]} max-h-[90vh] flex flex-col shadow-2xl animate-slide-up`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border flex-shrink-0">
          <h3 className="font-display text-lg font-bold tracking-wide text-brand">{title}</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-accent-red transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ── FormField ─────────────────────────────────────────────────────────────────
export function FormField({ label, required, error, children }) {
  return (
    <div className="mb-4">
      {label && (
        <label className="form-label">
          {label}{required && <span className="text-accent-red ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && <p className="text-accent-red text-xs mt-1">{error}</p>}
    </div>
  );
}

// ── Select ────────────────────────────────────────────────────────────────────
export const Select = forwardRef(function Select({ children, className, ...props }, ref) {
  return (
    <select className={`form-input ${className || ''}`} ref={ref} {...props}>
      {children}
    </select>
  );
});

// ── KpiCard ───────────────────────────────────────────────────────────────────
export function KpiCard({ label, value, icon: Icon, color = '#00D4FF' }) {
  return (
    <div className="kpi-card">
      <div className="text-2xl opacity-80 flex-shrink-0" style={{ color }}>
        <Icon className="w-7 h-7" />
      </div>
      <div>
        <div className="font-display font-bold text-2xl leading-none" style={{ color }}>{value}</div>
        <div className="text-[11px] text-slate-500 uppercase tracking-wide mt-1 font-display">{label}</div>
      </div>
    </div>
  );
}
