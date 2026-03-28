import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { DataTable, PageHeader, Modal, FormField, StatusBadge } from '@/components/ui';

export default function StationsPage() {
  const [modal, setModal] = useState(null);
  const qc = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['stations'],
    queryFn: () => api.get('/stations').then((r) => r.data),
  });

  const saveMutation = useMutation({
    mutationFn: (b) => b.id ? api.put(`/stations/${b.id}`, b) : api.post('/stations', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['stations'] }); toast.success('Station saved!'); setModal(null); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const toggleActive = async (id, is_active) => {
    try {
      if (!is_active) await api.delete(`/stations/${id}`);
      else await api.put(`/stations/${id}`, { is_active: true });
      qc.invalidateQueries({ queryKey: ['stations'] });
      toast.success(is_active ? 'Station enabled' : 'Station disabled');
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  };

  const permanentDelete = async (station) => {
    if (!window.confirm(`Permanently delete "${station.name}"?\n\nThis cannot be undone. Only works if no sessions exist for this station.`)) return;
    try {
      await api.delete(`/stations/${station.id}/permanent`);
      qc.invalidateQueries({ queryKey: ['stations'] });
      toast.success('Station deleted');
    } catch (e) { toast.error(e.response?.data?.error || 'Cannot delete — station has session history. Disable it instead.'); }
  };

  const openModal = (item = {}) => { reset(item); setModal(item); };

  const columns = [
    { key: 'id',          label: '#',        render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'name',        label: 'Name',     render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'console',     label: 'Console',  render: (r) => <span className="text-slate-300">{r.console || '—'}</span> },
    { key: 'description', label: 'Notes',    render: (r) => <span className="text-slate-500 text-xs">{r.description || '—'}</span> },
    { key: 'is_active',   label: 'Status',   render: (r) => <StatusBadge value={r.is_active ? 'Active' : 'Retired'} /> },
    { key: '_a', label: '', render: (r) => (
      <div className="flex gap-1.5">
        <button className="btn-ghost btn-sm" onClick={() => openModal(r)}>Edit</button>
        {r.is_active
          ? <button className="btn-ghost btn-sm" onClick={() => toggleActive(r.id, false)}>Disable</button>
          : <button className="btn-green btn-sm" onClick={() => toggleActive(r.id, true)}>Enable</button>}
        <button className="btn-danger btn-sm" onClick={() => permanentDelete(r)} title="Permanently delete (only if no session history)">Delete</button>
      </div>
    )},
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader>
        <div className="flex-1">
          <p className="text-sm text-slate-500">
            <span className="text-brand font-semibold">Delete</span> = permanent removal (fails if sessions exist).{' '}
            <span className="text-slate-400 font-semibold">Disable</span> = hide from session creation but keep history.
          </p>
        </div>
        <button className="btn-primary" onClick={() => openModal({})}>+ Add Station</button>
      </PageHeader>

      <div className="card">
        <DataTable columns={columns} data={data?.data} loading={isLoading} emptyMessage="No stations configured" />
      </div>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal?.id ? 'Edit Station' : '+ New Station'} size="md">
        <form onSubmit={handleSubmit((d) => saveMutation.mutate({ ...d, id: modal?.id }))}>
          <div className="grid grid-cols-2 gap-x-4">
            <FormField label="Station Name" required>
              <input className="form-input" placeholder="e.g. Station 1" {...register('name', { required: true })} />
            </FormField>
            <FormField label="Console/Platform">
              <input className="form-input" placeholder="e.g. PlayStation 5" {...register('console')} />
            </FormField>
          </div>
          <FormField label="Description / Notes">
            <textarea className="form-input resize-none" rows={2} {...register('description')} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saveMutation.isPending}>
              {modal?.id ? 'Save Changes' : '+ Add Station'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
