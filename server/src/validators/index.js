const { body, param, query, validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ error: 'Validation failed', details: errors.array() });
  }
  next();
};

const rules = {
  login: [
    body('username').trim().isLength({ min: 3, max: 50 }).escape(),
    body('password').isLength({ min: 6, max: 100 }),
  ],

  createUser: [
    body('username').trim().isLength({ min: 3, max: 50 }).matches(/^[a-zA-Z0-9_]+$/).escape(),
    body('password').isLength({ min: 8, max: 100 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('role').isIn(['admin', 'user']),
  ],

  updateUser: [
    param('id').isInt({ min: 1 }),
    body('role').optional().isIn(['admin', 'user']),
    body('is_active').optional().isBoolean(),
    body('email').optional().isEmail().normalizeEmail(),
    body('password').optional().isLength({ min: 8, max: 100 }),
  ],

  createStation: [
    body('name').trim().isLength({ min: 1, max: 50 }).escape(),
    body('console').optional().trim().isLength({ max: 100 }).escape(),
    body('description').optional().trim().isLength({ max: 500 }).escape(),
    body('is_active').optional().isBoolean(),
  ],

  updateStation: [
    param('id').isInt({ min: 1 }),
    body('name').optional().trim().isLength({ min: 1, max: 50 }).escape(),
    body('console').optional().trim().isLength({ max: 100 }).escape(),
    body('description').optional().trim().isLength({ max: 500 }).escape(),
    body('is_active').optional().isBoolean(),
  ],

  createSession: [
    body('station_id').isInt({ min: 1 }),
    body('duration_min').optional().isInt({ min: 1, max: 720 }),
    body('rate_id').optional().isInt({ min: 1 }),
    body('mode').isIn(['Solo', 'Accompanied']),
    body('client_name').optional().trim().isLength({ max: 150 }).escape(),
    body('client_id').optional().isInt({ min: 1 }),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  extendSession: [
    param('id').isInt({ min: 1 }),
    body('extra_minutes').isInt({ min: 15, max: 480 }),
  ],

  createPayment: [
    body('total_amount').isFloat({ min: 0.01 }),
    body('paid_amount').isFloat({ min: 0.01 }),
    body('method').isIn(['Cash', 'MPESA', 'EMOLA', 'Card', 'Transfer', 'Other']),
    body('session_id').optional().isInt({ min: 1 }),
    body('client_name').optional().trim().isLength({ max: 150 }).escape(),
    body('reference').optional().trim().isLength({ max: 100 }).escape(),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  createClient: [
    body('name').trim().isLength({ min: 1, max: 150 }).escape(),
    body('phone').optional().trim().isLength({ max: 30 }).escape(),
    body('email').optional().isEmail().normalizeEmail(),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  createEquipment: [
    body('name').trim().isLength({ min: 1, max: 150 }).escape(),
    body('category').optional().isIn(['Console','Game','Cable','Headset','Controller','Monitor','PC','Peripheral','Other']),
    body('serial_number').optional().trim().isLength({ max: 100 }).escape(),
    body('status').optional().isIn(['New','In Use','Damaged','In Maintenance','Retired']),
    body('location').optional().trim().isLength({ max: 100 }).escape(),
    body('purchase_date').optional().isISO8601(),
    body('purchase_value').optional().isFloat({ min: 0 }),
    body('warranty_until').optional().isISO8601(),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  createMaintenance: [
    body('description').trim().isLength({ min: 1, max: 1000 }).escape(),
    body('equipment_id').optional().isInt({ min: 1 }),
    body('equipment_name').optional().trim().isLength({ max: 150 }).escape(),
    body('technician').optional().trim().isLength({ max: 100 }).escape(),
    body('estimated_cost').optional().isFloat({ min: 0 }),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  closeMaintenance: [
    param('id').isInt({ min: 1 }),
    body('actual_cost').isFloat({ min: 0 }),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  createFinancial: [
    body('description').trim().isLength({ min: 1, max: 500 }).escape(),
    body('type').isIn(['Income', 'Expense']),
    body('amount').isFloat({ min: 0.01 }),
    body('category').optional().trim().isLength({ max: 50 }).escape(),
    body('method').optional().trim().isLength({ max: 30 }).escape(),
    body('date').optional().isISO8601(),
    body('notes').optional().trim().isLength({ max: 500 }).escape(),
  ],

  dateRange: [
    query('start_date').optional({ values: 'falsy' }).isISO8601(),
    query('end_date').optional({ values: 'falsy' }).isISO8601(),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 500 }),
    query('offset').optional({ values: 'falsy' }).isInt({ min: 0 }),
  ],

  idParam: [param('id').isInt({ min: 1 })],
};

module.exports = { validate, rules };
