const router = require('express').Router();
const { query } = require('../config/db');
const { authenticate, requireAdmin, audit } = require('../middleware/auth');
const { rules, validate } = require('../validators');
const { asyncHandler } = require('../middleware/errorHandler');

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { active_only } = req.query;
  let sql = 'SELECT * FROM stations';
  const params = [];
  if (active_only === 'true') { sql += ' WHERE is_active = true'; }
  sql += ' ORDER BY id';
  const r = await query(sql, params);
  res.json({ data: r.rows });
}));

router.get('/status', authenticate, asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM v_station_status');
  res.json({ data: r.rows });
}));

router.get('/:id', authenticate, rules.idParam, validate, asyncHandler(async (req, res) => {
  const [station, sessions] = await Promise.all([
    query('SELECT * FROM stations WHERE id = $1', [req.params.id]),
    query(
      'SELECT id, client_name, mode, status, started_at, duration_min, total_amount FROM sessions WHERE station_id = $1 ORDER BY started_at DESC LIMIT 20',
      [req.params.id]
    ),
  ]);
  if (!station.rows.length) return res.status(404).json({ error: 'Station not found' });
  res.json({ ...station.rows[0], recent_sessions: sessions.rows });
}));

router.post('/', authenticate, requireAdmin, rules.createStation, validate, audit('CREATE_STATION', 'stations'), asyncHandler(async (req, res) => {
  const { name, console: consoleName, description, is_active } = req.body;
  const r = await query(
    'INSERT INTO stations (name, console, description, is_active) VALUES ($1,$2,$3,$4) RETURNING *',
    [name, consoleName || null, description || null, is_active !== false]
  );
  res.status(201).json(r.rows[0]);
}));

router.put('/:id', authenticate, requireAdmin, rules.updateStation, validate, audit('UPDATE_STATION', 'stations'), asyncHandler(async (req, res) => {
  const { name, console: consoleName, description, is_active } = req.body;
  const r = await query(
    'UPDATE stations SET name=COALESCE($1,name), console=COALESCE($2,console), description=COALESCE($3,description), is_active=COALESCE($4,is_active), updated_at=NOW() WHERE id=$5 RETURNING *',
    [name, consoleName, description, is_active, req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Station not found' });
  res.json(r.rows[0]);
}));

router.delete('/:id', authenticate, requireAdmin, rules.idParam, validate, audit('DELETE_STATION', 'stations'), asyncHandler(async (req, res) => {
  const occupied = await query("SELECT id FROM sessions WHERE station_id=$1 AND status='Active'", [req.params.id]);
  if (occupied.rows.length) return res.status(409).json({ error: 'Station has active sessions' });
  const r = await query('UPDATE stations SET is_active=false, updated_at=NOW() WHERE id=$1 RETURNING id', [req.params.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Station not found' });
  res.json({ message: 'Station deactivated' });
}));

module.exports = router;

// Hard delete — only if no sessions ever linked
router.delete('/:id/permanent', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const sessions = await query('SELECT id FROM sessions WHERE station_id=$1 LIMIT 1', [req.params.id]);
  if (sessions.rows.length) {
    return res.status(409).json({ error: 'Cannot delete station with session history. Disable it instead.' });
  }
  const r = await query('DELETE FROM stations WHERE id=$1 RETURNING id', [req.params.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Station not found' });
  res.json({ message: 'Station permanently deleted' });
}));
