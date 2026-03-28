import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fmt } from '@/lib/fmt';
import { Loading, Modal, FormField, Select, StatusBadge } from '@/components/ui';
import { ArrowLeft, Trophy, Users, Plus, Zap } from 'lucide-react';

function BracketView({ players, onEliminate, onAssignStation, stations }) {
  const active = players.filter((p) => !p.is_eliminated);
  const eliminated = players.filter((p) => p.is_eliminated);

  return (
    <div className="space-y-5">
      {/* Active players */}
      <div>
        <div className="text-xs font-display font-bold uppercase tracking-widest text-accent-green mb-3">
          Active Players ({active.length})
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {active.map((p) => (
            <div key={p.id} className="bg-surface-panel border border-border rounded-xl p-3 relative">
              <div className="font-semibold text-sm text-white mb-1">{p.player_name}</div>
              {p.station_name
                ? <div className="text-xs text-accent-teal font-mono">{p.station_name}</div>
                : <div className="text-xs text-slate-500">No station assigned</div>}
              <div className="flex gap-1.5 mt-2.5">
                <button
                  className="btn-ghost btn-sm flex-1 text-xs"
                  onClick={() => onAssignStation(p)}
                >
                  🖥 Station
                </button>
                <button
                  className="btn-danger btn-sm flex-1 text-xs"
                  onClick={() => onEliminate(p.id)}
                >
                  ✕ Out
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Eliminated */}
      {eliminated.length > 0 && (
        <div>
          <div className="text-xs font-display font-bold uppercase tracking-widest text-slate-500 mb-3">
            Eliminated ({eliminated.length})
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
            {eliminated.map((p) => (
              <div key={p.id} className="bg-surface-panel border border-border/50 rounded-lg p-2.5 opacity-50">
                <div className="text-sm text-slate-400 line-through">{p.player_name}</div>
                {p.station_name && <div className="text-xs text-slate-600 mt-0.5">{p.station_name}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {active.length === 1 && (
        <div className="bg-brand/10 border border-brand/30 rounded-2xl p-6 text-center">
          <Trophy className="w-12 h-12 text-brand mx-auto mb-3" />
          <div className="font-display text-2xl font-bold text-brand mb-1">🏆 WINNER!</div>
          <div className="text-white text-xl font-semibold">{active[0].player_name}</div>
        </div>
      )}
    </div>
  );
}

export default function TournamentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [addPlayerOpen, setAddPlayerOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['tournament', id],
    queryFn: () => api.get(`/tournaments/${id}`).then((r) => r.data),
    refetchInterval: 10_000,
  });

  const { data: stationsData } = useQuery({
    queryKey: ['stations-status'],
    queryFn: () => api.get('/stations/status').then((r) => r.data),
    enabled: !!assignTarget,
  });

  const { register: regPlayer, handleSubmit: handlePlayer, reset: resetPlayer, formState: { isSubmitting: addingPlayer } } = useForm();
  const { register: regStation, handleSubmit: handleStation } = useForm();

  const addPlayer = useMutation({
    mutationFn: (b) => api.post(`/tournaments/${id}/players`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tournament', id] }); toast.success('Player added!'); resetPlayer(); setAddPlayerOpen(false); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const updatePlayer = useMutation({
    mutationFn: ({ playerId, ...b }) => api.patch(`/tournaments/${id}/players/${playerId}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tournament', id] }); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const removePlayer = useMutation({
    mutationFn: (playerId) => api.delete(`/tournaments/${id}/players/${playerId}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tournament', id] }); toast.success('Player removed'); },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const handleEliminate = (playerId) => {
    if (!window.confirm('Eliminate this player?')) return;
    updatePlayer.mutate({ playerId, is_eliminated: true });
  };

  const handleAssignStation = (d) => {
    const stationId = parseInt(d.station_id) || null;
    updatePlayer.mutate({ playerId: assignTarget.id, station_id: stationId });
    setAssignTarget(null);
  };

  if (isLoading) return <Loading />;
  if (!data) return <div className="text-slate-500 text-center py-16">Tournament not found</div>;

  const players    = data.players || [];
  const active     = players.filter((p) => !p.is_eliminated);
  const totalPrize = data.prize > 0 ? fmt.currency(data.prize) : '—';
  const totalFees  = fmt.currency(parseFloat(data.entry_fee) * players.length);
  const isFull     = players.length >= data.max_players;
  const allStations = stationsData?.data ?? [];

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button onClick={() => navigate('/tournaments')} className="text-slate-500 hover:text-white mt-1">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-2xl font-bold text-white">{data.name}</h1>
            <StatusBadge value={data.status} />
          </div>
          <div className="text-slate-500 text-sm mt-1">{fmt.date(data.tournament_date)}</div>
        </div>
        {!isFull && data.status === 'Open' && (
          <button className="btn-primary" onClick={() => setAddPlayerOpen(true)}>
            <Plus className="w-4 h-4" /> Add Player
          </button>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Players', value: `${players.length} / ${data.max_players}`, color: 'text-accent-teal' },
          { label: 'Still Active', value: active.length, color: 'text-accent-green' },
          { label: 'Entry Fee', value: fmt.currency(data.entry_fee), color: 'text-brand' },
          { label: 'Prize Pool', value: totalPrize, color: 'text-accent-green' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-surface-card border border-border rounded-xl p-4 text-center">
            <div className="text-[11px] uppercase tracking-widest text-slate-500 mb-1 font-display">{label}</div>
            <div className={`font-mono font-bold text-lg ${color}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* Bracket */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title flex items-center gap-2"><Users className="w-4 h-4" /> Bracket — Elimination Round</h2>
          <span className="text-xs text-slate-500">Total fees collected: {totalFees}</span>
        </div>
        <div className="p-5">
          {players.length === 0
            ? <div className="text-center py-10 text-slate-600 text-sm">No players yet. Add players to start the bracket.</div>
            : <BracketView players={players} onEliminate={handleEliminate} onAssignStation={setAssignTarget} stations={allStations} />}
        </div>
      </div>

      {/* Add player modal */}
      <Modal open={addPlayerOpen} onClose={() => setAddPlayerOpen(false)} title="+ Add Player" size="sm">
        <form onSubmit={handlePlayer((d) => addPlayer.mutate({ player_name: d.player_name }))}>
          <FormField label="Player Name" required>
            <input className="form-input" placeholder="Player name" {...regPlayer('player_name', { required: true })} autoFocus />
          </FormField>
          <div className="text-xs text-slate-500 mb-4">
            {players.length} / {data.max_players} players registered
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={() => setAddPlayerOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={addingPlayer || addPlayer.isPending}>+ Add Player</button>
          </div>
        </form>
      </Modal>

      {/* Assign station modal */}
      <Modal open={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Assign Station — ${assignTarget?.player_name}`} size="sm">
        <form onSubmit={handleStation(handleAssignStation)}>
          <FormField label="Station">
            <Select {...regStation('station_id')} defaultValue={assignTarget?.station_id || ''}>
              <option value="">None (remove assignment)</option>
              {allStations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.console || ''} {s.status === 'Occupied' && s.session_id ? '🔴 (Session active)' : ''}
                </option>
              ))}
            </Select>
          </FormField>
          <p className="text-xs text-slate-500 mb-4">
            Tournament stations can be assigned regardless of session status — players share stations during tournaments.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={() => setAssignTarget(null)}>Cancel</button>
            <button type="submit" className="btn-primary">🖥 Assign</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
