const db = require('../db');

const selectActiveSub = db.prepare(`
  SELECT s.*, p.name AS plan_name, p.interval_days
  FROM subscriptions s
  JOIN subscription_plans p ON p.id = s.plan_id
  WHERE s.user_id = ? AND s.status = 'active' AND datetime(s.expires_at) > datetime('now')
  ORDER BY datetime(s.expires_at) DESC
  LIMIT 1
`);

function requireActiveSubscription(req, res, next) {
  const userId = req.auth && req.auth.userId;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const active = selectActiveSub.get(userId);
  if (!active) {
    return res.status(402).json({ error: 'Subscription required', code: 'SUBSCRIPTION_REQUIRED' });
  }
  req.subscription = active;
  next();
}

module.exports = { requireActiveSubscription };