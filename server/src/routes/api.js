const router = require('express').Router();
const { query, withTransaction } = require('../config/db');
const { authenticate, requireAdmin, audit } = require('../middleware/auth');
const { rules, validate } = require('../validators');
const { asyncHandler } = require('../middleware/errorHandler');

// ── DASHBOARD ───────────────────────────────────────────────────────────────
router.get('/dashboard', authenticate, asyncHandler(async (req, res) => {
  const [kpis, stations, recent] = await Promise.all([
    query('SELECT * FROM v_dashboard'),
    query('SELECT * FROM v_station_status'),
    query("SELECT s.id, s.client_name, s.station_name, s.mode, s.status, s.started_at, s.duration_min, s.total_amount, s.payment_status FROM sessions s WHERE DATE(s.started_at) = CURRENT_DATE ORDER BY s.started_at DESC LIMIT 20"),
  ]);
  res.json({ kpis: kpis.rows[0], stations: stations.rows, recent_sessions: recent.rows });
}));

// ── PAYMENTS ────────────────────────────────────────────────────────────────
router.get('/payments', authenticate, rules.dateRange, validate, asyncHandler(async (req, res) => {
  const { method, start_date, end_date, limit = 50, offset = 0 } = req.query;
  let sql = 'SELECT p.*, s.station_name, s.mode, s.duration_min FROM payments p LEFT JOIN sessions s ON p.session_id = s.id WHERE 1=1';
  const params = [];
  let i = 1;
  if (method)     { params.push(method);     sql += ` AND p.method=$${i++}`; }
  if (start_date) { params.push(start_date); sql += ` AND DATE(p.created_at) >= $${i++}`; }
  if (end_date)   { params.push(end_date);   sql += ` AND DATE(p.created_at) <= $${i++}`; }
  params.push(limit, offset);
  sql += ` ORDER BY p.created_at DESC LIMIT $${i++} OFFSET $${i}`;
  const r = await query(sql, params);
  res.json({ data: r.rows });
}));

router.post('/payments', authenticate, rules.createPayment, validate, audit('CREATE_PAYMENT', 'payments'), asyncHandler(async (req, res) => {
  const { session_id, client_name, total_amount, paid_amount, method, reference, notes } = req.body;

  const r = await withTransaction(async (client) => {
    const pay = await client.query(
      'INSERT INTO payments (session_id, client_name, total_amount, paid_amount, method, reference, notes, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
      [session_id || null, client_name || 'Guest', total_amount, paid_amount, method, reference || null, notes || null, req.user.id]
    );

    if (session_id) {
      const status = parseFloat(paid_amount) >= parseFloat(total_amount) ? 'Paid' : 'Partial';
      await client.query('UPDATE sessions SET payment_status=$1 WHERE id=$2', [status, session_id]);
    }

    await client.query(
      "INSERT INTO financial (description, category, type, amount, method, session_id, created_by) VALUES ($1,'Session','Income',$2,$3,$4,$5)",
      [`Payment${session_id ? ' session #' + session_id : ''} - ${client_name || 'Guest'}`, paid_amount, method, session_id || null, req.user.id]
    );

    return pay.rows[0];
  });

  res.status(201).json(r);
}));

// ── CLIENTS ─────────────────────────────────────────────────────────────────
router.get('/clients', authenticate, asyncHandler(async (req, res) => {
  const { search, limit = 50, offset = 0 } = req.query;
  let sql = `SELECT c.*, (SELECT COUNT(*) FROM sessions s WHERE s.client_id=c.id) AS total_sessions, (SELECT COALESCE(SUM(p.paid_amount),0) FROM payments p JOIN sessions s ON p.session_id=s.id WHERE s.client_id=c.id) AS total_spent FROM clients c WHERE c.is_active=true`;
  const params = [];
  if (search) { params.push(`%${search}%`); sql += ` AND (c.name ILIKE $1 OR c.phone ILIKE $1)`; }
  params.push(limit, offset);
  sql += ` ORDER BY c.name ASC LIMIT $${params.length - 1} OFFSET $${params.length}`;
  const r = await query(sql, params);
  res.json({ data: r.rows });
}));

router.get('/clients/:id', authenticate, rules.idParam, validate, asyncHandler(async (req, res) => {
  const [c, s] = await Promise.all([
    query('SELECT * FROM clients WHERE id=$1', [req.params.id]),
    query('SELECT id, started_at, station_name, mode, duration_min, total_amount, status FROM sessions WHERE client_id=$1 ORDER BY started_at DESC LIMIT 20', [req.params.id]),
  ]);
  if (!c.rows.length) return res.status(404).json({ error: 'Client not found' });
  res.json({ ...c.rows[0], sessions: s.rows });
}));

router.post('/clients', authenticate, rules.createClient, validate, audit('CREATE_CLIENT', 'clients'), asyncHandler(async (req, res) => {
  const { name, phone, email, notes } = req.body;
  const exists = await query("SELECT id FROM clients WHERE name ILIKE $1 AND is_active=true", [name]);
  if (exists.rows.length) return res.status(409).json({ error: 'Client already exists' });
  const r = await query(
    'INSERT INTO clients (name, phone, email, notes) VALUES ($1,$2,$3,$4) RETURNING *',
    [name, phone || null, email || null, notes || null]
  );
  res.status(201).json(r.rows[0]);
}));

router.put('/clients/:id', authenticate, rules.idParam, validate, audit('UPDATE_CLIENT', 'clients'), asyncHandler(async (req, res) => {
  const { name, phone, email, notes } = req.body;
  const r = await query(
    'UPDATE clients SET name=COALESCE($1,name), phone=COALESCE($2,phone), email=COALESCE($3,email), notes=COALESCE($4,notes), updated_at=NOW() WHERE id=$5 RETURNING *',
    [name, phone, email, notes, req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Client not found' });
  res.json(r.rows[0]);
}));

// ── EQUIPMENT ───────────────────────────────────────────────────────────────
router.get('/equipment', authenticate, asyncHandler(async (req, res) => {
  const { status, category, start_date, end_date } = req.query;
  let sql = 'SELECT * FROM equipment WHERE 1=1';
  const params = [];
  let i = 1;
  if (status)   { params.push(status);   sql += ` AND status=$${i++}`; }
  if (category) { params.push(category); sql += ` AND category=$${i++}`; }
  if (start_date) { params.push(start_date); sql += ` AND purchase_date >= $${i++}`; }
  if (end_date)   { params.push(end_date);   sql += ` AND purchase_date <= $${i++}`; }
  sql += ' ORDER BY created_at DESC';
  const r = await query(sql, params);
  res.json({ data: r.rows });
}));

router.post('/equipment', authenticate, requireAdmin, rules.createEquipment, validate, audit('CREATE_EQUIPMENT', 'equipment'), asyncHandler(async (req, res) => {
  const { name, category, serial_number, status, location, purchase_date, purchase_value, warranty_until, notes } = req.body;
  const r = await query(
    'INSERT INTO equipment (name, category, serial_number, status, location, purchase_date, purchase_value, warranty_until, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
    [name, category || 'Other', serial_number || null, status || 'In Use', location || null, purchase_date || null, purchase_value || null, warranty_until || null, notes || null]
  );
  res.status(201).json(r.rows[0]);
}));

router.put('/equipment/:id', authenticate, requireAdmin, rules.idParam, validate, audit('UPDATE_EQUIPMENT', 'equipment'), asyncHandler(async (req, res) => {
  const { name, category, serial_number, status, location, purchase_date, purchase_value, warranty_until, notes } = req.body;
  const r = await query(
    'UPDATE equipment SET name=COALESCE($1,name), category=COALESCE($2,category), serial_number=COALESCE($3,serial_number), status=COALESCE($4,status), location=COALESCE($5,location), purchase_date=COALESCE($6,purchase_date), purchase_value=COALESCE($7,purchase_value), warranty_until=COALESCE($8,warranty_until), notes=COALESCE($9,notes), updated_at=NOW() WHERE id=$10 RETURNING *',
    [name, category, serial_number, status, location, purchase_date, purchase_value, warranty_until, notes, req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Equipment not found' });
  res.json(r.rows[0]);
}));

router.delete('/equipment/:id', authenticate, requireAdmin, rules.idParam, validate, audit('DELETE_EQUIPMENT', 'equipment'), asyncHandler(async (req, res) => {
  const r = await query("UPDATE equipment SET status='Retired', updated_at=NOW() WHERE id=$1 RETURNING id", [req.params.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Equipment not found' });
  res.json({ message: 'Equipment retired' });
}));

// ── MAINTENANCE ─────────────────────────────────────────────────────────────
router.get('/maintenance', authenticate, asyncHandler(async (req, res) => {
  const { status, start_date, end_date } = req.query;
  let sql = 'SELECT m.*, e.name AS equipment_ref FROM maintenance m LEFT JOIN equipment e ON m.equipment_id=e.id WHERE 1=1';
  const params = [];
  let i = 1;
  if (status)     { params.push(status);     sql += ` AND m.status=$${i++}`; }
  if (start_date) { params.push(start_date); sql += ` AND DATE(m.opened_at) >= $${i++}`; }
  if (end_date)   { params.push(end_date);   sql += ` AND DATE(m.opened_at) <= $${i++}`; }
  sql += ' ORDER BY m.opened_at DESC';
  const r = await query(sql, params);
  res.json({ data: r.rows });
}));

router.post('/maintenance', authenticate, rules.createMaintenance, validate, audit('CREATE_MAINTENANCE', 'maintenance'), asyncHandler(async (req, res) => {
  const { equipment_id, equipment_name, description, technician, estimated_cost, notes } = req.body;
  const r = await withTransaction(async (client) => {
    const m = await client.query(
      "INSERT INTO maintenance (equipment_id, equipment_name, description, technician, estimated_cost, notes, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *",
      [equipment_id || null, equipment_name || null, description, technician || null, estimated_cost || 0, notes || null, req.user.id]
    );
    if (equipment_id) {
      await client.query("UPDATE equipment SET status='In Maintenance', updated_at=NOW() WHERE id=$1", [equipment_id]);
    }
    return m.rows[0];
  });
  res.status(201).json(r);
}));

router.put('/maintenance/:id', authenticate, rules.idParam, validate, audit('UPDATE_MAINTENANCE', 'maintenance'), asyncHandler(async (req, res) => {
  const { status, technician, notes, estimated_cost } = req.body;
  const r = await query(
    'UPDATE maintenance SET status=COALESCE($1,status), technician=COALESCE($2,technician), notes=COALESCE($3,notes), estimated_cost=COALESCE($4,estimated_cost) WHERE id=$5 RETURNING *',
    [status, technician, notes, estimated_cost, req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Maintenance record not found' });
  res.json(r.rows[0]);
}));

router.patch('/maintenance/:id/close', authenticate, rules.closeMaintenance, validate, audit('CLOSE_MAINTENANCE', 'maintenance'), asyncHandler(async (req, res) => {
  const { actual_cost, notes } = req.body;
  const r = await withTransaction(async (client) => {
    const m = await client.query(
      "UPDATE maintenance SET status='Closed', closed_at=NOW(), actual_cost=$1, notes=COALESCE($2,notes) WHERE id=$3 RETURNING *",
      [actual_cost, notes, req.params.id]
    );
    if (!m.rows.length) throw Object.assign(new Error('Maintenance record not found'), { status: 404 });
    const record = m.rows[0];
    if (record.equipment_id) {
      await client.query("UPDATE equipment SET status='In Use', updated_at=NOW() WHERE id=$1", [record.equipment_id]);
    }
    if (parseFloat(actual_cost) > 0) {
      await client.query(
        "INSERT INTO financial (description, category, type, amount, method, created_by) VALUES ($1,'Maintenance','Expense',$2,'Cash',$3)",
        [`Maintenance #${req.params.id} - ${record.equipment_name || ''}`, actual_cost, req.user.id]
      );
    }
    return record;
  });
  res.json(r);
}));

// ── FINANCIAL ───────────────────────────────────────────────────────────────
router.get('/financial', authenticate, rules.dateRange, validate, asyncHandler(async (req, res) => {
  const { type, start_date, end_date, category, limit = 100, offset = 0 } = req.query;
  let sql = 'SELECT * FROM financial WHERE 1=1';
  const params = [];
  let i = 1;
  if (type)       { params.push(type);       sql += ` AND type=$${i++}`; }
  if (category)   { params.push(category);   sql += ` AND category=$${i++}`; }
  if (start_date) { params.push(start_date); sql += ` AND date >= $${i++}`; }
  if (end_date)   { params.push(end_date);   sql += ` AND date <= $${i++}`; }
  params.push(limit, offset);
  sql += ` ORDER BY created_at DESC LIMIT $${i++} OFFSET $${i}`;
  const [data, totals] = await Promise.all([
    query(sql, params),
    query("SELECT type, COALESCE(SUM(amount),0) AS total FROM financial GROUP BY type"),
  ]);
  res.json({ data: data.rows, totals: totals.rows });
}));

router.post('/financial', authenticate, rules.createFinancial, validate, audit('CREATE_FINANCIAL', 'financial'), asyncHandler(async (req, res) => {
  const { description, category, type, amount, method, date, notes } = req.body;
  const r = await query(
    'INSERT INTO financial (description, category, type, amount, method, date, notes, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
    [description, category || null, type, amount, method || null, date || null, notes || null, req.user.id]
  );
  res.status(201).json(r.rows[0]);
}));

// ── REPORTS ─────────────────────────────────────────────────────────────────
router.get('/reports/monthly', authenticate, rules.dateRange, validate, asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const params = [];
  let i = 1;

  // Build separate date filters — payments use created_at, financial uses date column
  let payFilter = '';
  let finFilter = '';
  if (start_date) {
    params.push(start_date);
    payFilter += ` AND created_at >= $${i}::date`;
    finFilter += ` AND date >= $${i}::date`;
    i++;
  }
  if (end_date) {
    params.push(end_date);
    payFilter += ` AND created_at < ($${i}::date + INTERVAL '1 month')`;
    finFilter += ` AND date < ($${i}::date + INTERVAL '1 month')`;
    i++;
  }

  const [monthly, methods, categories] = await Promise.all([
    query(
      `SELECT
         DATE_TRUNC('month', created_at)::DATE AS month,
         TO_CHAR(DATE_TRUNC('month', created_at), 'Month YYYY') AS month_name,
         COUNT(*) AS total_payments,
         COALESCE(SUM(paid_amount), 0) AS total_revenue
       FROM payments
       WHERE 1=1${payFilter}
       GROUP BY DATE_TRUNC('month', created_at)
       ORDER BY DATE_TRUNC('month', created_at) DESC
       LIMIT 24`,
      params
    ),
    query(
      `SELECT method, COUNT(*) AS qty, COALESCE(SUM(paid_amount), 0) AS total
       FROM payments WHERE 1=1${payFilter}
       GROUP BY method ORDER BY total DESC`,
      params
    ),
    query(
      `SELECT category, COALESCE(SUM(amount), 0) AS total
       FROM financial WHERE type='Expense'${finFilter}
       GROUP BY category ORDER BY total DESC`,
      params
    ),
  ]);
  res.json({ monthly: monthly.rows, methods: methods.rows, categories: categories.rows });
}));

router.get('/reports/daily', authenticate, asyncHandler(async (req, res) => {
  const { date } = req.query;
  const d = date || 'CURRENT_DATE';
  const params = date ? [date] : [];
  const dateExpr = date ? '$1::date' : 'CURRENT_DATE';

  const [kpis, sessions, payments] = await Promise.all([
    query(`SELECT COUNT(*) FILTER (WHERE DATE(started_at)=${dateExpr}) AS sessions_count, COALESCE(SUM(total_amount) FILTER (WHERE DATE(started_at)=${dateExpr}),0) AS billed, (SELECT COALESCE(SUM(paid_amount),0) FROM payments WHERE DATE(created_at)=${dateExpr}) AS collected FROM sessions`, params),
    query(`SELECT * FROM sessions WHERE DATE(started_at)=${dateExpr} ORDER BY started_at`, params),
    query(`SELECT * FROM payments WHERE DATE(created_at)=${dateExpr} ORDER BY created_at DESC`, params),
  ]);
  res.json({ kpis: kpis.rows[0], sessions: sessions.rows, payments: payments.rows });
}));

// ── SETTINGS ────────────────────────────────────────────────────────────────
router.get('/settings', authenticate, asyncHandler(async (req, res) => {
  const [cfg, stations] = await Promise.all([
    query('SELECT key, value, description FROM settings ORDER BY id'),
    query('SELECT * FROM stations ORDER BY id'),
  ]);
  const config = {};
  cfg.rows.forEach((r) => (config[r.key] = r.value));
  res.json({ config, stations: stations.rows });
}));

router.put('/settings', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const updates = req.body;
  const allowed = ['business_name','address','phone','email','nuit','manager','rate_solo','rate_accompanied','rate_tournament'];
  for (const [key, value] of Object.entries(updates)) {
    if (!allowed.includes(key)) continue;
    if (typeof value !== 'string' || value.length > 300) continue;
    await query('UPDATE settings SET value=$1, updated_at=NOW() WHERE key=$2', [value.trim(), key]);
  }
  res.json({ success: true });
}));

module.exports = router;
