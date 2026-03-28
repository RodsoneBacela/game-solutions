const router = require('express').Router();
const { query } = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { body, validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ error: 'Validation failed', details: errors.array() });
  next();
};

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM rates WHERE is_active=true ORDER BY mode, duration_min');
  res.json({ data: r.rows });
}));

router.post('/',
  authenticate, requireAdmin,
  [
    body('name').trim().isLength({ min: 1, max: 100 }).escape(),
    body('duration_min').isInt({ min: 1, max: 720 }),
    body('amount').isFloat({ min: 0 }),
    body('mode').isIn(['Solo','Accompanied']),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, duration_min, amount, mode } = req.body;
    const r = await query(
      'INSERT INTO rates (name, duration_min, amount, mode) VALUES ($1,$2,$3,$4) RETURNING *',
      [name, duration_min, amount, mode]
    );
    res.status(201).json(r.rows[0]);
  })
);

router.put('/:id',
  authenticate, requireAdmin,
  [
    body('name').optional().trim().isLength({ min: 1, max: 100 }).escape(),
    body('duration_min').optional().isInt({ min: 1, max: 720 }),
    body('amount').optional().isFloat({ min: 0 }),
    body('mode').optional().isIn(['Solo','Accompanied']),
    body('is_active').optional().isBoolean(),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, duration_min, amount, mode, is_active } = req.body;
    const r = await query(
      `UPDATE rates SET
         name=COALESCE($1,name), duration_min=COALESCE($2,duration_min),
         amount=COALESCE($3,amount), mode=COALESCE($4,mode),
         is_active=COALESCE($5,is_active), updated_at=NOW()
       WHERE id=$6 RETURNING *`,
      [name, duration_min, amount, mode, is_active, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Rate not found' });
    res.json(r.rows[0]);
  })
);

router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const r = await query('UPDATE rates SET is_active=false WHERE id=$1 RETURNING id', [req.params.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Rate not found' });
  res.json({ message: 'Rate deleted' });
}));

module.exports = router;
