import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { DataTable, PageHeader, Modal, FormField, StatusBadge } from '@/components/ui';

export default function TournamentsPage() {
  const [modal, setModal] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { max_players: 8, entry_fee: 0, prize: 0 },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['tournaments'],
    queryFn: () => api.get('/tournaments').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (b) => api.post('/tournaments', b),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['tournaments'] });
      toast.success('Tournament created!');
      reset();
      setModal(false);
      navigate(`/tournaments/${res.data.id}`);
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const changeStatus = async (id, status) => {
    try { await api.patch(`/tournaments/${id}`, { status }); qc.invalidateQueries({ queryKey: ['tournaments'] }); toast.success(`Status: ${status}`); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  };

  const STATUS_COLORS = { Open: 'text-accent-green', 'In Progress': 'text-brand', Finished: 'text-slate-400', Cancelled: 'text-accent-red' };

  const columns = [
    { key: 'id',              label: '#',         render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'name',            label: 'Tournament', render: (r) => <span className="font-semibold text-white cursor-pointer hover:text-brand" onClick={() => navigate(`/tournaments/${r.id}`)}>{r.name}</span> },
    { key: 'tournament_date', label: 'Date',       render: (r) => <span className="text-sm">{fmt.date(r.tournament_date)}</span> },
    { key: 'player_count',    label: 'Players',    render: (r) => <span className="font-mono">{r.player_count}/{r.max_players}</span> },
    { key: 'entry_fee',       label: 'Entry Fee',  render: (r) => <span className="font-mono text-brand">{fmt.currency(r.entry_fee)}</span> },
    { key: 'prize',           label: 'Prize',      render: (r) => <span className="font-mono text-accent-green">{fmt.currency(r.prize)}</span> },
    { key: 'status',          label: 'Status',     render: (r) => <StatusBadge value={r.status} /> },
    { key: '_a', label: '', render: (r) => (
      <div className="flex gap-1.5">
        <button className="btn-primary btn-sm" onClick={() => navigate(`/tournaments/${r.id}`)}>Open</button>
        {r.status === 'Open' && <button className="btn-ghost btn-sm" onClick={() => changeStatus(r.id, 'In Progress')}>▶ Start</button>}
        {r.status === 'In Progress' && <button className="btn-ghost btn-sm" onClick={() => changeStatus(r.id, 'Finished')}>✓ Finish</button>}
      </div>
    )},
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader>
        <div className="flex-1" />
        <button className="btn-primary" onClick={() => setModal(true)}>+ New Tournament</button>
      </PageHeader>

      <div className="card">
        <DataTable columns={columns} data={data?.data} loading={isLoading} emptyMessage="No tournaments yet" />
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="🏆 New Tournament" size="md">
        <form onSubmit={handleSubmit((d) => createMutation.mutate({
          ...d,
          max_players: parseInt(d.max_players),
          entry_fee: parseFloat(d.entry_fee),
          prize: parseFloat(d.prize || 0),
        }))}>
          <FormField label="Tournament Name" required error={errors.name?.message}>
            <input className="form-input" placeholder="e.g. FIFA Weekend Cup" {...register('name', { required: 'Name required' })} />
          </FormField>
          <div className="grid grid-cols-2 gap-x-4">
            <FormField label="Date" required error={errors.tournament_date?.message}>
              <input type="date" className="form-input" {...register('tournament_date', { required: 'Date required' })} />
            </FormField>
            <FormField label="Number of Players (must be even)" required error={errors.max_players?.message}>
              <input type="number" min="2" step="2" className="form-input"
                {...register('max_players', { required: true, min: 2, validate: (v) => parseInt(v) % 2 === 0 || 'Must be an even number' })} />
            </FormField>
            <FormField label="Entry Fee (MZN)" required>
              <input type="number" step="0.01" min="0" className="form-input" {...register('entry_fee', { required: true })} />
            </FormField>
            <FormField label="Prize (MZN)">
              <input type="number" step="0.01" min="0" className="form-input" {...register('prize')} />
            </FormField>
          </div>
          <FormField label="Notes">
            <textarea className="form-input resize-none" rows={2} {...register('notes')} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting || createMutation.isPending}>🏆 Create Tournament</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
