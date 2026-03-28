import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { DataTable, PageHeader, Modal, FormField, Select, StatusBadge } from '@/components/ui';

const METHODS     = ['Cash','MPESA','EMOLA','Card','Transfer','Other'];
const EXPENSE_CATS = ['Maintenance','Salary','Rent','Electricity','Internet','Cleaning','Marketing','Other'];

function PaymentForm({ onClose }) {
  const qc = useQueryClient();
  const { register, handleSubmit, watch, formState: { isSubmitting } } = useForm();
  const total = parseFloat(watch('total_amount') || 0);
  const paid  = parseFloat(watch('paid_amount')  || 0);
  const diff  = paid - total;

  const mutation = useMutation({
    mutationFn: (b) => api.post('/payments', b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ledger'] });
      toast.success('Payment registered!');
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  return (
    <form onSubmit={handleSubmit((d) => mutation.mutate({
      client_name:  d.client_name || 'Guest',
      total_amount: parseFloat(d.total_amount),
      paid_amount:  parseFloat(d.paid_amount),
      method:       d.method,
      reference:    d.reference || null,
      notes:        d.notes || null,
    }))}>
      <div className="grid grid-cols-2 gap-x-4">
        <FormField label="Client / Description">
          <input className="form-input" placeholder="Client name" {...register('client_name')} />
        </FormField>
        <FormField label="Method" required>
          <Select {...register('method', { required: true })}>
            {METHODS.map((m) => <option key={m}>{m}</option>)}
          </Select>
        </FormField>
        <FormField label="Total (MZN)" required>
          <input type="number" step="0.01" min="0" className="form-input" {...register('total_amount', { required: true })} />
        </FormField>
        <FormField label="Paid (MZN)" required>
          <input type="number" step="0.01" min="0" className="form-input" {...register('paid_amount', { required: true })} />
        </FormField>
      </div>
      {(total > 0 || paid > 0) && (
        <div className={`rounded-xl p-3 text-center text-sm font-mono mb-4 ${diff >= 0 ? 'bg-accent-green/10 border border-accent-green/20 text-accent-green' : 'bg-accent-red/10 border border-accent-red/20 text-accent-red'}`}>
          {diff > 0 ? `Change: ${fmt.currency(diff)}` : diff < 0 ? `Outstanding: ${fmt.currency(Math.abs(diff))}` : 'Exact ✓'}
        </div>
      )}
      <FormField label="Reference (MPESA/EMOLA)">
        <input className="form-input" placeholder="Confirmation #" {...register('reference')} />
      </FormField>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={isSubmitting || mutation.isPending}>+ Register Payment</button>
      </div>
    </form>
  );
}

function ExpenseForm({ onClose }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: { date: new Date().toISOString().slice(0, 10) },
  });
  const mutation = useMutation({
    mutationFn: (b) => api.post('/financial', { ...b, type: 'Expense' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ledger'] }); toast.success('Expense registered!'); onClose(); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  return (
    <form onSubmit={handleSubmit((d) => mutation.mutate(d))}>
      <FormField label="Description" required>
        <input className="form-input" placeholder="e.g. Electricity bill" {...register('description', { required: true })} />
      </FormField>
      <div className="grid grid-cols-2 gap-x-4">
        <FormField label="Category">
          <Select {...register('category')}>{EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}</Select>
        </FormField>
        <FormField label="Amount (MZN)" required>
          <input type="number" step="0.01" min="0" className="form-input" {...register('amount', { required: true })} />
        </FormField>
        <FormField label="Method">
          <Select {...register('method')}>{METHODS.map((m) => <option key={m}>{m}</option>)}</Select>
        </FormField>
        <FormField label="Date">
          <input type="date" className="form-input" {...register('date')} />
        </FormField>
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn-danger" disabled={isSubmitting || mutation.isPending}>− Register Expense</button>
      </div>
    </form>
  );
}

export default function LedgerPage() {
  const [modal,    setModal]    = useState(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate,  setStartDate]  = useState('');
  const [endDate,    setEndDate]    = useState('');
  const [applied,    setApplied]    = useState({ type: '', start_date: '', end_date: '' });

  // Always fetch both — no enabled condition that could silently block
  const { data: payData, isLoading: payLoading } = useQuery({
    queryKey: ['ledger', 'pay', applied.start_date, applied.end_date],
    queryFn: () => api.get('/payments', { params: { start_date: applied.start_date || undefined, end_date: applied.end_date || undefined, limit: 500 } }).then((r) => r.data),
  });

  const { data: finData, isLoading: finLoading } = useQuery({
    queryKey: ['ledger', 'fin', applied.start_date, applied.end_date],
    queryFn: () => api.get('/financial', { params: { type: 'Expense', start_date: applied.start_date || undefined, end_date: applied.end_date || undefined, limit: 500 } }).then((r) => r.data),
  });

  // Build merged rows
  const payments  = payData?.data || [];
  const expenses  = finData?.data || [];

  const incomeRows = payments.map((p) => ({
    id:          `P${p.id}`,
    date:         p.created_at,
    description:  [p.client_name !== 'Guest' && p.client_name, p.session_id && `Session #${p.session_id}`, p.station_name, p.mode, p.duration_min && `${p.duration_min}min`].filter(Boolean).join(' · ') || 'Payment',
    category:     p.session_id ? 'Session' : 'Manual',
    type:         'Income',
    amount:       p.paid_amount,
    method:       p.method,
    reference:    p.reference,
    extra:        (() => { const b = parseFloat(p.balance); if (b > 0) return `+${fmt.currency(b)} change`; if (b < 0) return `${fmt.currency(Math.abs(b))} due`; return 'Exact'; })(),
  }));

  const expenseRows = expenses.map((f) => ({
    id:          `F${f.id}`,
    date:         f.date || f.created_at,
    description:  f.description,
    category:     f.category || '—',
    type:         'Expense',
    amount:       f.amount,
    method:       f.method,
    extra:        null,
  }));

  // Apply type filter client-side (avoids the enabled/disabled query complexity)
  let allRows = [...incomeRows, ...expenseRows];
  if (applied.type === 'Income')  allRows = incomeRows;
  if (applied.type === 'Expense') allRows = expenseRows;
  allRows.sort((a, b) => new Date(b.date) - new Date(a.date));

  const totalIncome  = incomeRows.reduce((s, r) => s + parseFloat(r.amount || 0), 0);
  const totalExpense = expenseRows.reduce((s, r) => s + parseFloat(r.amount || 0), 0);
  const netBalance   = totalIncome - totalExpense;

  const columns = [
    { key: 'date',        label: 'Date',        render: (r) => <span className="text-xs text-slate-400 whitespace-nowrap">{fmt.datetime(r.date)}</span> },
    { key: 'description', label: 'Description', className: 'max-w-xs',
      render: (r) => <div><div className="text-sm font-medium text-white">{r.description}</div><div className="text-xs text-slate-500">{r.category}</div></div> },
    { key: 'type',   label: 'Type',   render: (r) => <StatusBadge value={r.type} /> },
    { key: 'amount', label: 'Amount',
      render: (r) => <span className={`font-mono text-sm font-semibold ${r.type === 'Income' ? 'text-accent-green' : 'text-accent-red'}`}>{r.type === 'Income' ? '+' : '−'}{fmt.currency(r.amount)}</span> },
    { key: 'method', label: 'Method', render: (r) => r.method ? <StatusBadge value={r.method} /> : <span className="text-slate-600">—</span> },
    { key: 'extra',  label: 'Change / Due', render: (r) => <span className="text-xs text-slate-400">{r.extra || '—'}</span> },
  ];

  const applyFilters = () => setApplied({ type: typeFilter, start_date: startDate, end_date: endDate });

  return (
    <div className="animate-fade-in space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-accent-green/10 border border-accent-green/20 rounded-xl p-4 text-center">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 mb-1 font-display">Total Income</div>
          <div className="font-mono text-accent-green font-semibold text-lg">{fmt.currency(totalIncome)}</div>
          <div className="text-[10px] text-slate-600 mt-1">{incomeRows.length} transactions</div>
        </div>
        <div className="bg-accent-red/10 border border-accent-red/20 rounded-xl p-4 text-center">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 mb-1 font-display">Total Expenses</div>
          <div className="font-mono text-accent-red font-semibold text-lg">{fmt.currency(totalExpense)}</div>
          <div className="text-[10px] text-slate-600 mt-1">{expenseRows.length} entries</div>
        </div>
        <div className="bg-brand/10 border border-brand/20 rounded-xl p-4 text-center">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 mb-1 font-display">Net Balance</div>
          <div className={`font-mono font-semibold text-lg ${netBalance >= 0 ? 'text-accent-green' : 'text-accent-red'}`}>{fmt.currency(netBalance)}</div>
        </div>
      </div>

      {/* Filters */}
      <PageHeader>
        <div className="flex flex-wrap gap-3 flex-1">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">Type</div>
            <select className="form-input min-w-[130px]" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">All</option>
              <option value="Income">Income</option>
              <option value="Expense">Expense</option>
            </select>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">From</div>
            <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">To</div>
            <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div className="self-end">
            <button className="btn-ghost" onClick={applyFilters}>Filter</button>
          </div>
          {(applied.start_date || applied.end_date || applied.type) && (
            <div className="self-end">
              <button className="btn-ghost" onClick={() => { setTypeFilter(''); setStartDate(''); setEndDate(''); setApplied({ type: '', start_date: '', end_date: '' }); }}>
                × Clear
              </button>
            </div>
          )}
        </div>
        <div className="flex gap-2 self-end">
          <button className="btn-primary" onClick={() => setModal('payment')}>+ Payment</button>
          <button className="btn-danger"  onClick={() => setModal('expense')}>− Expense</button>
        </div>
      </PageHeader>

      <div className="card">
        <DataTable
          columns={columns}
          data={allRows}
          loading={payLoading || finLoading}
          emptyMessage="No records found"
        />
      </div>

      <Modal open={modal === 'payment'} onClose={() => setModal(null)} title="+ Register Payment" size="md">
        <PaymentForm onClose={() => setModal(null)} />
      </Modal>
      <Modal open={modal === 'expense'} onClose={() => setModal(null)} title="− Register Expense" size="md">
        <ExpenseForm onClose={() => setModal(null)} />
      </Modal>
    </div>
  );
}
