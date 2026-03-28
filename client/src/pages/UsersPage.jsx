import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { DataTable, Loading, PageHeader, Modal, FormField, Select, StatusBadge } from '@/components/ui';

export default function UsersPage() {
  const [modal, setModal] = useState(false);
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm({ defaultValues: { role: 'user' } });

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/auth/users').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (body) => api.post('/auth/users', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); toast.success('User created!'); reset(); setModal(false); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const patchUser = async (id, body) => {
    try {
      await api.patch(`/auth/users/${id}`, body);
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success('User updated!');
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  };

  const columns = [
    { key: 'id', label: '#', render: (r) => <span className="font-mono text-accent-teal">#{r.id}</span> },
    { key: 'username', label: 'Username', render: (r) => <span className="font-medium font-mono">{r.username}</span> },
    { key: 'email', label: 'Email', render: (r) => <span className="text-slate-400 text-xs">{r.email || '—'}</span> },
    { key: 'role', label: 'Role', render: (r) => <StatusBadge value={r.role} /> },
    { key: 'is_active', label: 'Status', render: (r) => <StatusBadge value={r.is_active ? 'Active' : 'Cancelled'} /> },
    { key: 'last_login', label: 'Last Login', render: (r) => <span className="text-xs text-slate-500">{fmt.datetime(r.last_login)}</span> },
    { key: '_actions', label: '', render: (r) => (
      <div className="flex gap-1.5">
        <button className="btn-ghost btn-sm" onClick={() => patchUser(r.id, { role: r.role === 'admin' ? 'user' : 'admin' })}>
          {r.role === 'admin' ? 'Make User' : 'Make Admin'}
        </button>
        {r.is_active
          ? <button className="btn-danger btn-sm" onClick={() => patchUser(r.id, { is_active: false })}>Deactivate</button>
          : <button className="btn-green btn-sm" onClick={() => patchUser(r.id, { is_active: true })}>Activate</button>}
      </div>
    )},
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader>
        <div className="flex-1 text-sm text-slate-500">{data?.data?.length || 0} users registered</div>
        <button className="btn-primary" onClick={() => setModal(true)}>+ New User</button>
      </PageHeader>
      <div className="card">
        <DataTable columns={columns} data={data?.data} loading={isLoading} emptyMessage="No users found" />
      </div>
      <Modal open={modal} onClose={() => setModal(false)} title="+ New User" size="sm">
        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))}>
          <FormField label="Username" required><input className="form-input" placeholder="letters, numbers, underscore" {...register('username', { required: true })} /></FormField>
          <FormField label="Password" required><input type="password" className="form-input" placeholder="Min. 8 characters" {...register('password', { required: true })} /></FormField>
          <FormField label="Email"><input type="email" className="form-input" placeholder="Optional" {...register('email')} /></FormField>
          <FormField label="Role" required><Select {...register('role', { required: true })}><option value="user">User</option><option value="admin">Admin</option></Select></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>+ Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ── SETTINGS ──────────────────────────────────────────────────────────────────
