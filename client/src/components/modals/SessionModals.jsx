import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { Modal, FormField, Select } from '@/components/ui';

export function NewSessionModal({ open, onClose }) {
  const qc = useQueryClient();

  const { data: stationsData } = useQuery({
    queryKey: ['stations-status'],
    queryFn: () => api.get('/stations/status').then((r) => r.data),
    enabled: open,
    refetchOnMount: true,
  });

  const { data: ratesData } = useQuery({
    queryKey: ['rates'],
    queryFn: () => api.get('/rates').then((r) => r.data),
    enabled: open,
    staleTime: 60_000,
  });

  const { register, handleSubmit, watch, reset, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { mode: 'Solo', station_id: '', rate_id: '' },
  });

  const mode      = watch('mode');
  const rate_id   = watch('rate_id');
  const station_id = watch('station_id');

  const allStations   = stationsData?.data ?? [];
  const availableStations = allStations.filter((s) => s.status === 'Available');
  const filteredRates = (ratesData?.data ?? []).filter((r) => r.mode === mode);
  const selectedRate  = filteredRates.find((r) => String(r.id) === String(rate_id));

  useEffect(() => {
    if (availableStations.length > 0 && !station_id) {
      setValue('station_id', String(availableStations[0].id));
    }
  }, [availableStations.length]);

  useEffect(() => {
    if (filteredRates.length > 0) setValue('rate_id', String(filteredRates[0].id));
  }, [mode, ratesData]);

  useEffect(() => {
    if (!open) reset({ mode: 'Solo', station_id: '', rate_id: '' });
  }, [open]);

  const mutation = useMutation({
    mutationFn: (body) => api.post('/sessions', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['stations-status'] });
      toast.success('Session started!');
      reset({ mode: 'Solo', station_id: '', rate_id: '' });
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed to start session'),
  });

  const onSubmit = (data) => {
    const stationId = parseInt(data.station_id);
    if (!stationId || isNaN(stationId)) { toast.error('Please select a station'); return; }
    const rateId = parseInt(data.rate_id);
    if (!rateId || isNaN(rateId)) { toast.error('Please select a rate'); return; }
    const rate = filteredRates.find((r) => r.id === rateId);
    mutation.mutate({
      station_id:   stationId,
      mode:         data.mode,
      duration_min: rate?.duration_min || 60,
      rate_id:      rateId,
      client_name:  data.client_name || 'Guest',
      notes:        data.notes || null,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="▶ New Session" size="lg">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-2 gap-x-4">
          <FormField label="Client Name">
            <input className="form-input" placeholder="Leave blank for Guest" {...register('client_name')} />
          </FormField>

          <FormField label="Station" required error={errors.station_id?.message}>
            <Select {...register('station_id', { required: 'Select a station', validate: (v) => (v && v !== '') || 'Select a station' })}>
              <option value="">Select station...</option>
              {allStations.map((s) => (
                <option key={s.id} value={s.id} disabled={s.status !== 'Available'}>
                  {s.name} — {s.console || ''}{s.status !== 'Available' ? ' 🔴 OCCUPIED' : ' ✅'}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Mode" required>
            <Select {...register('mode')}>
              <option value="Solo">Solo</option>
              <option value="Accompanied">Accompanied</option>
            </Select>
          </FormField>

          <FormField label="Rate / Duration" required error={errors.rate_id?.message}>
            <Select {...register('rate_id', { required: 'Select a rate' })}>
              <option value="">Select rate...</option>
              {filteredRates.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {fmt.currency(r.amount)}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        {selectedRate && (
          <div className="bg-accent-green/10 border border-accent-green/20 rounded-xl p-4 text-center mb-4">
            <div className="text-[11px] uppercase tracking-widest text-slate-500 mb-1 font-display">Amount</div>
            <div className="font-mono text-accent-green text-2xl font-semibold">{fmt.currency(selectedRate.amount)}</div>
            <div className="text-xs text-slate-500 mt-1">{selectedRate.duration_min} minutes</div>
          </div>
        )}

        <FormField label="Notes">
          <textarea className="form-input resize-none" rows={2} placeholder="Optional notes..." {...register('notes')} />
        </FormField>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) ? <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" /> : '▶ Start Session'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function CloseSessionModal({ session, onClose }) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.patch(`/sessions/${session.id}/close`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['stations-status'] });
      toast.success('Session closed');
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed to close session'),
  });

  return (
    <Modal open={!!session} onClose={onClose} title="Close Session" size="sm">
      <p className="text-slate-400 text-sm mb-5">
        Close session <span className="text-white font-semibold">#{session?.id}</span> for{' '}
        <span className="text-white font-semibold">{session?.client_name}</span>?
        <br /><span className="text-xs text-slate-500 mt-1 block">Amount: {fmt.currency(session?.total_amount)}</span>
      </p>
      <div className="flex justify-end gap-3">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-danger" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending ? 'Closing...' : '■ Close Session'}
        </button>
      </div>
    </Modal>
  );
}

export function ExtendSessionModal({ session, onClose }) {
  const qc = useQueryClient();
  const { data: ratesData } = useQuery({
    queryKey: ['rates'],
    queryFn: () => api.get('/rates').then((r) => r.data),
    enabled: !!session,
    staleTime: 60_000,
  });

  const { register, handleSubmit, watch } = useForm({ defaultValues: { rate_id: '' } });
  const rateId = watch('rate_id');

  const applicableRates = (ratesData?.data ?? []).filter(
    (r) => r.mode === (session?.mode === 'Accompanied' ? 'Accompanied' : 'Solo')
  );
  const selectedRate = applicableRates.find((r) => String(r.id) === String(rateId));

  const mutation = useMutation({
    mutationFn: (body) => api.patch(`/sessions/${session.id}/extend`, body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['sessions'] });
      toast.success(`Extended +${res.data.session.duration_min} min — ${fmt.currency(res.data.extra_amount)}`);
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed to extend'),
  });

  const onSubmit = (data) => {
    const rate = applicableRates.find((r) => String(r.id) === String(data.rate_id));
    if (!rate) { toast.error('Select a rate'); return; }
    mutation.mutate({ extra_minutes: rate.duration_min });
  };

  return (
    <Modal open={!!session} onClose={onClose} title="⏱ Extend Session" size="sm">
      <p className="text-slate-400 text-sm mb-4">
        Session <span className="text-white font-semibold">#{session?.id}</span> — {session?.client_name}
      </p>
      <form onSubmit={handleSubmit(onSubmit)}>
        <FormField label="Extra Time / Rate" required>
          <Select {...register('rate_id', { required: true })}>
            <option value="">Select rate...</option>
            {applicableRates.map((r) => (
              <option key={r.id} value={r.id}>{r.name} — {fmt.currency(r.amount)}</option>
            ))}
          </Select>
        </FormField>
        {selectedRate && (
          <div className="bg-accent-teal/10 border border-accent-teal/20 rounded-lg p-3 text-center mb-4 text-sm">
            <span className="font-mono text-accent-teal">+{selectedRate.duration_min} min · {fmt.currency(selectedRate.amount)}</span>
          </div>
        )}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={mutation.isPending}>⏱ Extend</button>
        </div>
      </form>
    </Modal>
  );
}
