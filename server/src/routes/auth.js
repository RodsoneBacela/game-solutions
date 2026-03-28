const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query, withTransaction } = require('../config/db');
const { authenticate, requireAdmin, audit } = require('../middleware/auth');
const { rules, validate } = require('../validators');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../config/logger');

const signAccess = (userId, role) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });

const signRefresh = () => crypto.randomBytes(64).toString('hex');

router.post('/login', rules.login, validate, asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  const result = await query(
    'SELECT id, username, role, password_hash, is_active FROM users WHERE username = $1',
    [username]
  );

  const user = result.rows[0];
  if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
    logger.warn('Failed login attempt', { username, ip: req.ip });
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const accessToken = signAccess(user.id, user.role);
  const refreshToken = signRefresh();
  const refreshHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)',
    [user.id, refreshHash, expiresAt]
  );
  await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

  logger.info('User logged in', { userId: user.id, username: user.username, ip: req.ip });

  res
    .cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
    .json({
      access_token: accessToken,
      user: { id: user.id, username: user.username, role: user.role },
    });
}));

router.post('/refresh', asyncHandler(async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (!token) return res.status(401).json({ error: 'Refresh token missing' });

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const result = await query(
    'SELECT rt.*, u.role, u.is_active FROM refresh_tokens rt JOIN users u ON rt.user_id = u.id WHERE rt.token_hash = $1 AND rt.expires_at > NOW()',
    [tokenHash]
  );

  if (!result.rows.length || !result.rows[0].is_active) {
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }

  const { user_id, role } = result.rows[0];
  const newAccessToken = signAccess(user_id, role);
  res.json({ access_token: newAccessToken });
}));

router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (token) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await query('DELETE FROM refresh_tokens WHERE token_hash = $1', [hash]);
  }
  res.clearCookie('refresh_token').json({ message: 'Logged out' });
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const r = await query('SELECT id, username, email, role, last_login, created_at FROM users WHERE id = $1', [req.user.id]);
  res.json(r.rows[0]);
}));

router.get('/users', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const r = await query('SELECT id, username, email, role, is_active, last_login, created_at FROM users ORDER BY created_at DESC');
  res.json({ data: r.rows });
}));

router.post('/users', authenticate, requireAdmin, rules.createUser, validate, audit('CREATE_USER', 'users'), asyncHandler(async (req, res) => {
  const { username, password, email, role } = req.body;
  const hash = await bcrypt.hash(password, 12);
  const r = await query(
    'INSERT INTO users (username, password_hash, email, role) VALUES ($1,$2,$3,$4) RETURNING id, username, email, role, created_at',
    [username, hash, email || null, role]
  );
  logger.info('User created', { createdBy: req.user.id, newUser: username });
  res.status(201).json(r.rows[0]);
}));

router.patch('/users/:id', authenticate, requireAdmin, rules.updateUser, validate, audit('UPDATE_USER', 'users'), asyncHandler(async (req, res) => {
  const { role, is_active, email, password } = req.body;
  const updates = [];
  const values = [];
  let idx = 1;

  if (role !== undefined)      { updates.push(`role=$${idx++}`);      values.push(role); }
  if (is_active !== undefined) { updates.push(`is_active=$${idx++}`); values.push(is_active); }
  if (email !== undefined)     { updates.push(`email=$${idx++}`);     values.push(email); }
  if (password)                { updates.push(`password_hash=$${idx++}`); values.push(await bcrypt.hash(password, 12)); }

  if (!updates.length) return res.status(422).json({ error: 'No fields to update' });

  values.push(req.params.id);
  const r = await query(
    `UPDATE users SET ${updates.join(',')}, updated_at=NOW() WHERE id=$${idx} RETURNING id, username, email, role, is_active`,
    values
  );
  if (!r.rows.length) return res.status(404).json({ error: 'User not found' });
  res.json(r.rows[0]);
}));

router.delete('/users/:id', authenticate, requireAdmin, rules.idParam, validate, audit('DELETE_USER', 'users'), asyncHandler(async (req, res) => {
  if (parseInt(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }
  const r = await query('UPDATE users SET is_active=false WHERE id=$1 RETURNING id', [req.params.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'User not found' });
  res.json({ message: 'User deactivated' });
}));

module.exports = router;
