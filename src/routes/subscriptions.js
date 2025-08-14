const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticateJWT } = require('../middleware/auth');

const router = Router();

const selectPlanById = db.prepare('SELECT * FROM subscription_plans WHERE id = ? AND is_active = 1');
const insertSubscription = db.prepare('INSERT INTO subscriptions (id, user_id, plan_id, status, started_at, expires_at, canceled_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
const updateSubscriptionStatus = db.prepare('UPDATE subscriptions SET status = ?, started_at = ?, expires_at = ?, canceled_at = ? WHERE id = ? AND user_id = ?');
const selectActiveSubscriptionForUser = db.prepare(`
  SELECT s.*, p.name AS plan_name, p.interval_days, p.price_cents
  FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
  WHERE s.user_id = ? AND s.status = 'active' AND datetime(s.expires_at) > datetime('now')
  ORDER BY datetime(s.expires_at) DESC LIMIT 1
`);
const selectSubscriptionsForUser = db.prepare(`
  SELECT s.*, p.name AS plan_name, p.interval_days, p.price_cents
  FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
  WHERE s.user_id = ?
  ORDER BY datetime(s.created_at) DESC
`);
const selectSubscriptionById = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?');

router.post('/checkout', authenticateJWT, (req, res) => {
  const { planId } = req.body || {};
  if (!planId) return res.status(400).json({ error: 'planId required' });
  const plan = selectPlanById.get(planId);
  if (!plan) return res.status(404).json({ error: 'plan not found or inactive' });

  const subscriptionId = uuidv4();
  const createdAt = new Date().toISOString();
  insertSubscription.run(subscriptionId, req.auth.userId, plan.id, 'pending', null, null, null, createdAt);
  res.status(201).json({ subscriptionId, plan: { id: plan.id, name: plan.name, price_cents: plan.price_cents }, status: 'pending' });
});

router.post('/confirm', authenticateJWT, (req, res) => {
  const { subscriptionId } = req.body || {};
  if (!subscriptionId) return res.status(400).json({ error: 'subscriptionId required' });
  const sub = selectSubscriptionById.get(subscriptionId, req.auth.userId);
  if (!sub) return res.status(404).json({ error: 'subscription not found' });
  if (sub.status === 'active') return res.json({ ok: true, status: 'active', subscriptionId });
  if (sub.status === 'canceled') return res.status(400).json({ error: 'subscription canceled' });

  // Mock payment success -> activate now
  const startedAt = new Date();
  const plan = selectPlanById.get(sub.plan_id);
  const expiresAt = new Date(startedAt.getTime() + (plan.interval_days || 30) * 24 * 60 * 60 * 1000);
  updateSubscriptionStatus.run('active', startedAt.toISOString(), expiresAt.toISOString(), null, subscriptionId, req.auth.userId);
  const active = selectSubscriptionById.get(subscriptionId, req.auth.userId);
  res.json({ ok: true, subscription: active });
});

router.post('/cancel', authenticateJWT, (req, res) => {
  const active = selectActiveSubscriptionForUser.get(req.auth.userId);
  if (!active) return res.status(400).json({ error: 'no active subscription' });
  const now = new Date().toISOString();
  updateSubscriptionStatus.run('canceled', active.started_at, active.expires_at, now, active.id, req.auth.userId);
  const updated = selectSubscriptionById.get(active.id, req.auth.userId);
  res.json({ ok: true, subscription: updated });
});

router.get('/my', authenticateJWT, (req, res) => {
  const list = selectSubscriptionsForUser.all(req.auth.userId);
  res.json({ subscriptions: list });
});

router.get('/status', authenticateJWT, (req, res) => {
  const active = selectActiveSubscriptionForUser.get(req.auth.userId);
  res.json({ active: Boolean(active), current: active || null });
});

module.exports = router;