const router = require('express').Router();
const { query } = require('../config/db');
const { authenticate, audit } = require('../middleware/auth');
const { rules, validate } = require('../validators');
const { asyncHandler } = require('../middleware/errorHandler');

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { status, start_date, end_date, station_id, limit = 50, offset = 0 } = req.query;
  let sql = 'SELECT s.*, st.console FROM sessions s LEFT JOIN stations st ON s.station_id = st.id WHERE 1=1';
  const params = [];
  let i = 1;
  if (status)     { params.push(status);     sql += ` AND s.status=$${i++}`; }
  if (station_id) { params.push(station_id); sql += ` AND s.station_id=$${i++}`; }
  if (start_date) { params.push(start_date); sql += ` AND DATE(s.started_at) >= $${i++}`; }
  if (end_date)   { params.push(end_date);   sql += ` AND DATE(s.started_at) <= $${i++}`; }
  params.push(parseInt(limit), parseInt(offset));
  sql += ` ORDER BY s.started_at DESC LIMIT $${i++} OFFSET $${i}`;
  const r = await query(sql, params);
  res.json({ data: r.rows, total: r.rowCount });
}));

router.get('/:id', authenticate, rules.idParam, validate, asyncHandler(async (req, res) => {
  const r = await query(
    'SELECT s.*, st.console FROM sessions s LEFT JOIN stations st ON s.station_id = st.id WHERE s.id=$1',
    [req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Session not found' });
  res.json(r.rows[0]);
}));

router.post('/', authenticate, rules.createSession, validate, audit('CREATE_SESSION', 'sessions'), asyncHandler(async (req, res) => {
  const { station_id, mode, duration_min, client_name, client_id, rate_id, notes } = req.body;

  const occupied = await query("SELECT id FROM sessions WHERE station_id=$1 AND status='Active'", [station_id]);
  if (occupied.rows.length) return res.status(409).json({ error: 'Station is occupied', station_id });

  const stationRow = await query('SELECT name FROM stations WHERE id=$1 AND is_active=true', [station_id]);
  if (!stationRow.rows.length) return res.status(404).json({ error: 'Station not found or inactive' });

  // Resolve duration and amount from rate_id first, then fallback
  let total_amount = 0;
  let resolved_duration = parseInt(duration_min) || 60;

  if (rate_id) {
    const rateRow = await query('SELECT amount, duration_min FROM rates WHERE id=$1 AND is_active=true', [rate_id]);
    if (rateRow.rows.length) {
      total_amount       = parseFloat(rateRow.rows[0].amount);
      resolved_duration  = rateRow.rows[0].duration_min;
    }
  }

  if (!total_amount && resolved_duration) {
    const settingRow = await query("SELECT key, value FROM settings WHERE key IN ('rate_solo','rate_accompanied')", []);
    const rates = {};
    settingRow.rows.forEach((r) => (rates[r.key] = parseFloat(r.value)));
    const hourlyRate = mode === 'Accompanied' ? (rates.rate_accompanied || 250) : (rates.rate_solo || 150);
    total_amount = (resolved_duration / 60) * hourlyRate;
  }

  const started_at     = new Date();
  const expected_end_at = new Date(started_at.getTime() + resolved_duration * 60000);

  const r = await query(
    `INSERT INTO sessions
       (client_name, client_id, station_id, station_name, mode, duration_min, total_amount, started_at, expected_end_at, notes, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [client_name || 'Guest', client_id || null, station_id, stationRow.rows[0].name,
     mode, resolved_duration, total_amount, started_at, expected_end_at, notes || null, req.user.id]
  );
  res.status(201).json(r.rows[0]);
}));

router.patch('/:id/close', authenticate, rules.idParam, validate, audit('CLOSE_SESSION', 'sessions'), asyncHandler(async (req, res) => {
  const r = await query(
    "UPDATE sessions SET status='Closed', ended_at=NOW() WHERE id=$1 AND status='Active' RETURNING *",
    [req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Active session not found' });
  res.json(r.rows[0]);
}));

router.patch('/:id/extend', authenticate, rules.extendSession, validate, audit('EXTEND_SESSION', 'sessions'), asyncHandler(async (req, res) => {
  const { extra_minutes } = req.body;
  const sess = await query("SELECT * FROM sessions WHERE id=$1 AND status='Active'", [req.params.id]);
  if (!sess.rows.length) return res.status(404).json({ error: 'Active session not found' });

  const s = sess.rows[0];
  // Find closest rate for extra time calculation
  const rateRow = await query(
    "SELECT amount, duration_min FROM rates WHERE mode=$1 AND is_active=true ORDER BY ABS(duration_min - $2) LIMIT 1",
    [s.mode === 'Accompanied' ? 'Accompanied' : 'Solo', extra_minutes]
  );
  let extra_amount = 0;
  if (rateRow.rows.length) {
    const r = rateRow.rows[0];
    extra_amount = (extra_minutes / r.duration_min) * parseFloat(r.amount);
  } else {
    const settingKey = s.mode === 'Accompanied' ? 'rate_accompanied' : 'rate_solo';
    const sr = await query('SELECT value FROM settings WHERE key=$1', [settingKey]);
    const rate = parseFloat(sr.rows[0]?.value || 150);
    extra_amount = (extra_minutes / 60) * rate;
  }

  const r = await query(
    "UPDATE sessions SET expected_end_at = expected_end_at + ($1 * INTERVAL '1 minute'), duration_min = duration_min + $1, total_amount = total_amount + $2 WHERE id=$3 RETURNING *",
    [extra_minutes, extra_amount, req.params.id]
  );
  res.json({ session: r.rows[0], extra_amount });
}));

router.patch('/:id', authenticate, rules.idParam, validate, asyncHandler(async (req, res) => {
  const { status, payment_status, notes } = req.body;
  const r = await query(
    'UPDATE sessions SET status=COALESCE($1,status), payment_status=COALESCE($2,payment_status), notes=COALESCE($3,notes) WHERE id=$4 RETURNING *',
    [status, payment_status, notes, req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Session not found' });
  res.json(r.rows[0]);
}));

module.exports = router;
