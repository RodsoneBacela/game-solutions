import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { Loading, Modal, FormField, Select, DataTable, StatusBadge } from '@/components/ui';

function RateForm({ defaultValues = {}, onClose, onSubmit, isPending }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues });
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FormField label="Name" required error={errors.name?.message}>
        <input className="form-input" placeholder="e.g. Solo 30 min" {...register('name', { required: 'Name required' })} />
      </FormField>
      <div className="grid grid-cols-2 gap-x-4">
        <FormField label="Mode" required>
          <Select {...register('mode', { required: true })}>
            <option value="Solo">Solo</option>
            <option value="Accompanied">Accompanied</option>
          </Select>
        </FormField>
        <FormField label="Duration (minutes)" required error={errors.duration_min?.message}>
          <input type="number" min="1" max="720" className="form-input"
            {...register('duration_min', { required: true, min: 1, valueAsNumber: true })} />
        </FormField>
        <FormField label="Price (MZN)" required error={errors.amount?.message}>
          <input type="number" step="0.01" min="0" className="form-input"
            {...register('amount', { required: true, min: 0, valueAsNumber: true })} />
        </FormField>
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={isPending}>
          {defaultValues.id ? 'Save Changes' : '+ Add Rate'}
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const [rateModal, setRateModal] = useState(null);
  const qc = useQueryClient();

  const { data: ratesData, isLoading } = useQuery({
    queryKey: ['rates'],
    queryFn: () => api.get('/rates').then((r) => r.data),
  });

  const saveMutation = useMutation({
    mutationFn: (b) => b.id ? api.put(`/rates/${b.id}`, b) : api.post('/rates', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rates'] }); toast.success('Rate saved!'); setRateModal(null); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/rates/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rates'] }); toast.success('Rate deleted'); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const confirmDelete = (rate) => {
    if (window.confirm(`Delete rate "${rate.name}"?`)) deleteMutation.mutate(rate.id);
  };

  const columns = [
    { key: 'name',         label: 'Name',     render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'mode',         label: 'Mode',     render: (r) => <StatusBadge value={r.mode} /> },
    { key: 'duration_min', label: 'Duration', render: (r) => <span className="font-mono">{r.duration_min} min</span> },
    { key: 'amount',       label: 'Price',    render: (r) => <span className="font-mono text-accent-green font-semibold">{fmt.currency(r.amount)}</span> },
    { key: '_a', label: '', render: (r) => (
      <div className="flex gap-1.5">
        <button className="btn-ghost btn-sm" onClick={() => setRateModal(r)}>Edit</button>
        <button className="btn-danger btn-sm" onClick={() => confirmDelete(r)}>Delete</button>
      </div>
    )},
  ];

  if (isLoading) return <Loading />;

  const solo        = (ratesData?.data || []).filter((r) => r.mode === 'Solo');
  const accompanied = (ratesData?.data || []).filter((r) => r.mode === 'Accompanied');

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Rates & Pricing</h2>
          <p className="text-slate-500 text-sm">Manage session rates. Add as many as needed.</p>
        </div>
        <button className="btn-primary" onClick={() => setRateModal({})}>+ Add Rate</button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="card">
          <div className="card-header"><h3 className="card-title">Solo Rates</h3></div>
          <DataTable columns={columns} data={solo} loading={false} emptyMessage="No solo rates" />
        </div>
        <div className="card">
          <div className="card-header"><h3 className="card-title">Accompanied Rates</h3></div>
          <DataTable columns={columns} data={accompanied} loading={false} emptyMessage="No accompanied rates" />
        </div>
      </div>

      <Modal open={rateModal !== null} onClose={() => setRateModal(null)} title={rateModal?.id ? 'Edit Rate' : '+ New Rate'} size="sm">
        <RateForm
          defaultValues={rateModal || {}}
          onClose={() => setRateModal(null)}
          isPending={saveMutation.isPending}
          onSubmit={(d) => saveMutation.mutate({ ...d, id: rateModal?.id })}
        />
      </Modal>
    </div>
  );
}
