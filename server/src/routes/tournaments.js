const router = require('express').Router();
const { query, withTransaction } = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { body, param, validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Validation failed', details: errors.array() });
  next();
};

// GET all tournaments
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const r = await query(
    `SELECT t.*,
       (SELECT COUNT(*) FROM tournament_players tp WHERE tp.tournament_id = t.id) AS player_count
     FROM tournaments t ORDER BY t.tournament_date DESC`
  );
  res.json({ data: r.rows });
}));

// GET single tournament with players
router.get('/:id', authenticate, asyncHandler(async (req, res) => {
  const [t, players] = await Promise.all([
    query('SELECT * FROM tournaments WHERE id=$1', [req.params.id]),
    query(
      `SELECT tp.*, s.name AS station_ref
       FROM tournament_players tp
       LEFT JOIN stations s ON tp.station_id = s.id
       WHERE tp.tournament_id=$1 ORDER BY tp.bracket_pos, tp.id`,
      [req.params.id]
    ),
  ]);
  if (!t.rows.length) return res.status(404).json({ error: 'Tournament not found' });
  res.json({ ...t.rows[0], players: players.rows });
}));

// POST create tournament
router.post('/',
  authenticate,
  [
    body('name').trim().isLength({ min: 1, max: 150 }).escape(),
    body('tournament_date').isISO8601(),
    body('entry_fee').isFloat({ min: 0 }),
    body('prize').optional().isFloat({ min: 0 }),
    body('max_players').isInt({ min: 2, max: 256 }).custom((v) => v % 2 === 0 || 'Must be even number'),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, tournament_date, entry_fee, prize, max_players, notes } = req.body;
    const r = await query(
      `INSERT INTO tournaments (name, tournament_date, entry_fee, prize, max_players, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [name, tournament_date, entry_fee, prize || 0, max_players, notes || null, req.user.id]
    );
    res.status(201).json(r.rows[0]);
  })
);

// PATCH update tournament status
router.patch('/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const { status, notes } = req.body;
    const r = await query(
      `UPDATE tournaments SET status=COALESCE($1,status), notes=COALESCE($2,notes) WHERE id=$3 RETURNING *`,
      [status, notes, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Tournament not found' });
    res.json(r.rows[0]);
  })
);

// DELETE tournament
router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM tournaments WHERE id=$1 RETURNING id', [req.params.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Tournament not found' });
  res.json({ message: 'Tournament deleted' });
}));

// POST add player to tournament
router.post('/:id/players',
  authenticate,
  [
    body('player_name').trim().isLength({ min: 1, max: 150 }).escape(),
    body('station_id').optional().isInt({ min: 1 }),
    body('bracket_pos').optional().isInt({ min: 1 }),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { player_name, station_id, bracket_pos } = req.body;
    const tid = req.params.id;

    const t = await query('SELECT * FROM tournaments WHERE id=$1', [tid]);
    if (!t.rows.length) return res.status(404).json({ error: 'Tournament not found' });

    const count = await query('SELECT COUNT(*) FROM tournament_players WHERE tournament_id=$1', [tid]);
    if (parseInt(count.rows[0].count) >= t.rows[0].max_players) {
      return res.status(409).json({ error: 'Tournament is full' });
    }

    let stationName = null;
    if (station_id) {
      const s = await query('SELECT name FROM stations WHERE id=$1', [station_id]);
      stationName = s.rows[0]?.name || null;
    }

    const r = await query(
      `INSERT INTO tournament_players (tournament_id, player_name, station_id, station_name, bracket_pos)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [tid, player_name, station_id || null, stationName, bracket_pos || null]
    );
    res.status(201).json(r.rows[0]);
  })
);

// PATCH update player (assign station, eliminate)
router.patch('/:id/players/:playerId',
  authenticate,
  asyncHandler(async (req, res) => {
    const { station_id, is_eliminated, bracket_pos } = req.body;
    let stationName = undefined;
    if (station_id !== undefined) {
      const s = station_id ? await query('SELECT name FROM stations WHERE id=$1', [station_id]) : { rows: [{ name: null }] };
      stationName = s.rows[0]?.name || null;
    }

    const sets = [];
    const vals = [];
    let i = 1;
    if (station_id !== undefined)     { sets.push(`station_id=$${i++}`, `station_name=$${i++}`); vals.push(station_id || null, stationName); }
    if (is_eliminated !== undefined)  { sets.push(`is_eliminated=$${i++}`); vals.push(is_eliminated); }
    if (bracket_pos !== undefined)    { sets.push(`bracket_pos=$${i++}`);   vals.push(bracket_pos); }
    if (!sets.length) return res.status(422).json({ error: 'Nothing to update' });

    vals.push(req.params.playerId, req.params.id);
    const r = await query(
      `UPDATE tournament_players SET ${sets.join(',')} WHERE id=$${i++} AND tournament_id=$${i} RETURNING *`,
      vals
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Player not found' });
    res.json(r.rows[0]);
  })
);

// DELETE player from tournament
router.delete('/:id/players/:playerId', authenticate, asyncHandler(async (req, res) => {
  const r = await query(
    'DELETE FROM tournament_players WHERE id=$1 AND tournament_id=$2 RETURNING id',
    [req.params.playerId, req.params.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'Player not found' });
  res.json({ message: 'Player removed' });
}));

module.exports = router;
