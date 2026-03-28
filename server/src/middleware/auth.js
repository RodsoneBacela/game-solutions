const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const logger = require('../config/logger');

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const result = await query(
      'SELECT id, username, role, is_active FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (!result.rows.length || !result.rows[0].is_active) {
      return res.status(401).json({ error: 'Account not found or deactivated' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    logger.warn('Invalid token attempt', { ip: req.ip });
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    logger.warn('Unauthorized admin access attempt', { userId: req.user?.id, ip: req.ip });
    return res.status(403).json({ error: 'Admin privileges required' });
  }
  next();
};

const audit = (action, entity) => async (req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode < 400) {
      query(
        'INSERT INTO audit_log (user_id, action, entity, entity_id, details, ip_address) VALUES ($1,$2,$3,$4,$5,$6)',
        [req.user?.id, action, entity, req.params?.id || null, JSON.stringify({ body: req.body, query: req.query }), req.ip]
      ).catch((err) => logger.error('Audit log failed', { error: err.message }));
    }
  });
  next();
};

module.exports = { authenticate, requireAdmin, audit };
