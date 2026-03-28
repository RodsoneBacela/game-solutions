import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { Modal, FormField, Select } from '@/components/ui';

const METHODS = ['Cash','MPESA','EMOLA','Card','Transfer','Other'];

export default function PaymentModal({ session, onClose, open }) {
  const isOpen = open !== undefined ? open : !!session;
  const qc = useQueryClient();
  const { register, handleSubmit, watch, reset, setValue, formState: { isSubmitting } } = useForm();

  const totalAmt = watch('total_amount');
  const paidAmt  = watch('paid_amount');
  const balance  = parseFloat(paidAmt || 0) - parseFloat(totalAmt || 0);

  useEffect(() => {
    if (session) {
      setValue('total_amount', session.total_amount || '');
      setValue('paid_amount',  session.total_amount || '');
      setValue('client_name',  session.client_name || '');
    }
  }, [session, setValue]);

  const mutation = useMutation({
    mutationFn: (body) => api.post('/payments', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['ledger'] });
      toast.success('Payment registered!');
      reset();
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed to register payment'),
  });

  const onSubmit = (data) => {
    mutation.mutate({
      session_id:   session?.id ?? null,
      client_name:  data.client_name || 'Guest',
      total_amount: parseFloat(data.total_amount),
      paid_amount:  parseFloat(data.paid_amount),
      method:       data.method,
      reference:    data.reference || null,
      notes:        data.notes || null,
    });
  };

  return (
    <Modal open={isOpen} onClose={onClose} title="◎ Register Payment" size="lg">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-2 gap-x-4">
          <FormField label="Session ID">
            <input className="form-input" defaultValue={session?.id || ''} {...register('session_id')} disabled={!!session} />
          </FormField>
          <FormField label="Client Name">
            <input className="form-input" placeholder="Guest" {...register('client_name')} />
          </FormField>
          <FormField label="Total Amount (MZN)" required>
            <input type="number" step="0.01" min="0" className="form-input" {...register('total_amount', { required: true })} />
          </FormField>
          <FormField label="Paid Amount (MZN)" required>
            <input type="number" step="0.01" min="0" className="form-input" {...register('paid_amount', { required: true })} />
          </FormField>
          <FormField label="Method" required>
            <Select {...register('method', { required: true })}>
              {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </FormField>
          <FormField label="Reference (MPESA/EMOLA)">
            <input className="form-input" placeholder="Confirmation number" {...register('reference')} />
          </FormField>
        </div>

        {(totalAmt || paidAmt) && (
          <div className={`rounded-xl p-3 text-center text-sm font-mono mb-4 ${
            balance > 0 ? 'bg-accent-green/10 border border-accent-green/20 text-accent-green' :
            balance < 0 ? 'bg-accent-red/10 border border-accent-red/20 text-accent-red' :
                          'bg-accent-green/10 border border-accent-green/20 text-accent-green'
          }`}>
            {balance > 0 ? `Change: ${fmt.currency(balance)}` :
             balance < 0 ? `Outstanding: ${fmt.currency(Math.abs(balance))}` :
             'Exact amount ✓'}
          </div>
        )}

        <FormField label="Notes">
          <textarea className="form-input resize-none" rows={2} {...register('notes')} />
        </FormField>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>◎ Confirm Payment</button>
        </div>
      </form>
    </Modal>
  );
}
