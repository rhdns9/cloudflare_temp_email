const jwt = require('jsonwebtoken');
const { getDb, getActiveSubscriptionForUser } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const userStmt = getDb().prepare('SELECT id, email, created_at FROM users WHERE id = ?');
    const user = userStmt.get(payload.userId);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

function requirePremium(req, res, next) {
  const sub = getActiveSubscriptionForUser(req.user.id);
  if (!sub) {
    return res.status(402).json({ error: 'Payment Required', code: 'NOT_PREMIUM' });
  }
  next();
}

module.exports = {
  requireAuth,
  requirePremium
};