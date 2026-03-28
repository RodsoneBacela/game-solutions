import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { DataTable, PageHeader, Modal, FormField, Select, StatusBadge } from '@/components/ui';

const CATEGORIES = ['Console','Game','Cable','Headset','Controller','Monitor','PC','Peripheral','Other'];
const EQ_STATUSES = ['New','In Use','Damaged','In Maintenance','Retired'];
const MAN_STATUSES = ['Open','In Progress','Waiting Parts'];

export default function EquipmentPage() {
  const [tab, setTab] = useState('equipment');
  const [eqModal, setEqModal]   = useState(null);
  const [manModal, setManModal] = useState(null);
  const [closeTarget, setCloseTarget] = useState(null);
  const [eqFilter, setEqFilter] = useState({ status: '', category: '' });
  const [manFilter, setManFilter] = useState({ status: '' });
  const qc = useQueryClient();

  const { data: eqData, isLoading: eqLoading } = useQuery({
    queryKey: ['equipment', eqFilter],
    queryFn: () => api.get('/equipment', { params: eqFilter }).then((r) => r.data),
    enabled: tab === 'equipment',
  });

  const { data: manData, isLoading: manLoading } = useQuery({
    queryKey: ['maintenance', manFilter],
    queryFn: () => api.get('/maintenance', { params: manFilter }).then((r) => r.data),
    enabled: tab === 'maintenance',
  });

  const { register: regEq, handleSubmit: handleEq, reset: resetEq } = useForm();
  const { register: regMan, handleSubmit: handleMan, reset: resetMan } = useForm();
  const { register: regClose, handleSubmit: handleClose, reset: resetClose } = useForm();

  const eqSave = useMutation({
    mutationFn: (b) => b.id ? api.put(`/equipment/${b.id}`, b) : api.post('/equipment', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['equipment'] }); toast.success('Saved!'); setEqModal(null); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const manCreate = useMutation({
    mutationFn: (b) => api.post('/maintenance', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['maintenance'] }); toast.success('Ticket opened!'); setManModal(null); resetMan(); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const manClose = useMutation({
    mutationFn: ({ id, ...b }) => api.patch(`/maintenance/${id}/close`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['maintenance','equipment'] }); toast.success('Ticket closed!'); setCloseTarget(null); resetClose(); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const updateManStatus = async (id, status) => {
    try { await api.put(`/maintenance/${id}`, { status }); qc.invalidateQueries({ queryKey: ['maintenance'] }); toast.success(`Status: ${status}`); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  };

  const openEqModal = (item = {}) => { resetEq(item); setEqModal(item); };
  const openManModal = (eq = null) => {
    resetMan(eq ? { equipment_name: eq.name, equipment_id: eq.id } : {});
    setManModal(eq || {});
  };

  const eqColumns = [
    { key: 'id',       label: '#',        render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'name',     label: 'Name',     render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'category', label: 'Category', render: (r) => <span className="text-slate-400 text-xs">{r.category}</span> },
    { key: 'serial_number', label: 'Serial', render: (r) => <span className="font-mono text-slate-500 text-xs">{r.serial_number || '—'}</span> },
    { key: 'status',   label: 'Status',   render: (r) => <StatusBadge value={r.status} /> },
    { key: 'location', label: 'Location', render: (r) => <span className="text-slate-400 text-xs">{r.location || '—'}</span> },
    { key: 'purchase_value', label: 'Value', render: (r) => r.purchase_value ? <span className="font-mono text-xs">{fmt.currency(r.purchase_value)}</span> : '—' },
    { key: '_a', label: '', render: (r) => (
      <div className="flex gap-1.5">
        <button className="btn-ghost btn-sm" onClick={() => openEqModal(r)}>Edit</button>
        <button className="btn-danger btn-sm" onClick={() => openManModal(r)}>⊕ Ticket</button>
      </div>
    )},
  ];

  const manColumns = [
    { key: 'id',             label: '#',           render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'equipment_name', label: 'Equipment',   render: (r) => <span className="font-medium">{r.equipment_name || '—'}</span> },
    { key: 'description',    label: 'Problem',     className: 'max-w-xs', render: (r) => <span className="text-sm text-slate-300 line-clamp-2">{r.description}</span> },
    { key: 'technician',     label: 'Technician',  render: (r) => <span className="text-slate-400 text-sm">{r.technician || '—'}</span> },
    { key: 'status',         label: 'Status',      render: (r) => <StatusBadge value={r.status} /> },
    { key: 'opened_at',      label: 'Opened',      render: (r) => <span className="text-xs text-slate-500">{fmt.date(r.opened_at)}</span> },
    { key: 'estimated_cost', label: 'Est.',         render: (r) => r.estimated_cost ? <span className="font-mono text-xs">{fmt.currency(r.estimated_cost)}</span> : '—' },
    { key: 'actual_cost',    label: 'Actual',      render: (r) => r.actual_cost ? <span className="font-mono text-xs text-accent-green">{fmt.currency(r.actual_cost)}</span> : '—' },
    { key: '_a', label: '', render: (r) => r.status !== 'Closed' && r.status !== 'Cancelled' ? (
      <div className="flex gap-1.5">
        {r.status === 'Open' && <button className="btn-ghost btn-sm" onClick={() => updateManStatus(r.id, 'In Progress')}>▶</button>}
        <button className="btn-green btn-sm" onClick={() => { resetClose({ actual_cost: r.estimated_cost || '' }); setCloseTarget(r); }}>✓ Close</button>
      </div>
    ) : null },
  ];

  return (
    <div className="animate-fade-in">
      <div className="flex gap-1 bg-surface-card border border-border rounded-xl p-1 mb-5 w-fit">
        {[['equipment','Equipment'],['maintenance','Maintenance']].map(([t, l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-display font-bold tracking-wide transition-all ${tab === t ? 'bg-brand text-black' : 'text-slate-400 hover:text-white'}`}>{l}</button>
        ))}
      </div>

      {tab === 'equipment' && (
        <>
          <PageHeader>
            <div className="flex flex-wrap gap-3 flex-1">
              {[{id:'status',label:'Status',opts:EQ_STATUSES},{id:'category',label:'Category',opts:CATEGORIES}].map(({id,label,opts}) => (
                <div key={id}>
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">{label}</div>
                  <select className="form-input min-w-[140px]" value={eqFilter[id]} onChange={(e) => setEqFilter({...eqFilter,[id]:e.target.value})}>
                    <option value="">All</option>{opts.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <button className="btn-primary self-end" onClick={() => openEqModal({})}>+ Add Equipment</button>
          </PageHeader>
          <div className="card">
            <DataTable columns={eqColumns} data={eqData?.data} loading={eqLoading} emptyMessage="No equipment found" />
          </div>
        </>
      )}

      {tab === 'maintenance' && (
        <>
          <PageHeader>
            <div className="flex gap-3 flex-1">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-display font-bold">Status</div>
                <select className="form-input min-w-[160px]" value={manFilter.status} onChange={(e) => setManFilter({status:e.target.value})}>
                  <option value="">All</option>
                  {['Open','In Progress','Waiting Parts','Closed','Cancelled'].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <button className="btn-danger self-end" onClick={() => openManModal(null)}>⊕ New Ticket</button>
          </PageHeader>
          <div className="card">
            <DataTable columns={manColumns} data={manData?.data} loading={manLoading} emptyMessage="No maintenance tickets" />
          </div>
        </>
      )}

      {/* Equipment modal */}
      <Modal open={eqModal !== null} onClose={() => setEqModal(null)} title={eqModal?.id ? 'Edit Equipment' : '◧ New Equipment'} size="lg">
        <form onSubmit={handleEq((d) => eqSave.mutate({ ...d, id: eqModal?.id }))}>
          <div className="grid grid-cols-2 gap-x-4">
            <FormField label="Name/Model" required><input className="form-input" {...regEq('name', { required: true })} /></FormField>
            <FormField label="Category"><Select {...regEq('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></FormField>
            <FormField label="Serial Number"><input className="form-input" {...regEq('serial_number')} /></FormField>
            <FormField label="Status"><Select {...regEq('status')}>{EQ_STATUSES.map((s) => <option key={s}>{s}</option>)}</Select></FormField>
            <FormField label="Location"><input className="form-input" placeholder="e.g. Station 1" {...regEq('location')} /></FormField>
            <FormField label="Purchase Value (MZN)"><input type="number" step="0.01" min="0" className="form-input" {...regEq('purchase_value')} /></FormField>
            <FormField label="Purchase Date"><input type="date" className="form-input" {...regEq('purchase_date')} /></FormField>
            <FormField label="Warranty Until"><input type="date" className="form-input" {...regEq('warranty_until')} /></FormField>
          </div>
          <FormField label="Notes"><textarea className="form-input resize-none" rows={2} {...regEq('notes')} /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setEqModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={eqSave.isPending}>{eqModal?.id ? 'Save Changes' : 'Add Equipment'}</button>
          </div>
        </form>
      </Modal>

      {/* New maintenance ticket modal - equipment name comes from registered equipment */}
      <Modal open={manModal !== null} onClose={() => setManModal(null)} title="⊕ New Maintenance Ticket" size="md">
        <form onSubmit={handleMan((d) => manCreate.mutate(d))}>
          <div className="grid grid-cols-2 gap-x-4">
            <FormField label="Equipment">
              <input className="form-input bg-surface-panel" readOnly={!!manModal?.id}
                {...regMan('equipment_name')}
                placeholder="Equipment name" />
              <input type="hidden" {...regMan('equipment_id')} />
            </FormField>
            <FormField label="Technician"><input className="form-input" placeholder="Technician name" {...regMan('technician')} /></FormField>
          </div>
          <FormField label="Problem Description" required>
            <textarea className="form-input resize-none" rows={3} placeholder="Describe the issue..." {...regMan('description', { required: true })} />
          </FormField>
          <div className="grid grid-cols-2 gap-x-4">
            <FormField label="Estimated Cost (MZN)"><input type="number" step="0.01" min="0" className="form-input" {...regMan('estimated_cost')} /></FormField>
            <FormField label="Notes"><input className="form-input" {...regMan('notes')} /></FormField>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setManModal(null)}>Cancel</button>
            <button type="submit" className="btn-danger" disabled={manCreate.isPending}>⊕ Open Ticket</button>
          </div>
        </form>
      </Modal>

      {/* Close ticket modal */}
      <Modal open={!!closeTarget} onClose={() => setCloseTarget(null)} title="✓ Close Ticket" size="sm">
        {closeTarget && (
          <form onSubmit={handleClose((d) => manClose.mutate({ id: closeTarget.id, ...d }))}>
            <p className="text-slate-400 text-sm mb-4">Ticket <span className="text-white font-semibold">#{closeTarget.id}</span>{closeTarget.equipment_name ? ` — ${closeTarget.equipment_name}` : ''}</p>
            <FormField label="Actual Cost (MZN)" required>
              <input type="number" step="0.01" min="0" className="form-input" {...regClose('actual_cost', { required: true })} />
            </FormField>
            <FormField label="Resolution Notes">
              <textarea className="form-input resize-none" rows={2} {...regClose('notes')} />
            </FormField>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className="btn-ghost" onClick={() => setCloseTarget(null)}>Cancel</button>
              <button type="submit" className="btn-green" disabled={manClose.isPending}>✓ Mark Closed</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
