const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb, addIntervalToDate, getActiveSubscriptionForUser } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/plans', (req, res) => {
  const plans = getDb().prepare('SELECT id, name, amount, currency, interval, interval_count FROM plans ORDER BY amount ASC').all();
  res.json({ plans });
});

router.get('/current', requireAuth, (req, res) => {
  const sub = getActiveSubscriptionForUser(req.user.id);
  res.json({ subscription: sub || null });
});

router.post('/checkout', requireAuth, (req, res) => {
  const { planId } = req.body || {};
  if (!planId) {
    return res.status(400).json({ error: 'planId is required' });
  }
  const plan = getDb().prepare('SELECT * FROM plans WHERE id = ?').get(planId);
  if (!plan) {
    return res.status(404).json({ error: 'Plan not found' });
  }
  if (plan.amount === 0) {
    return res.status(400).json({ error: 'Cannot checkout free plan' });
  }

  const paymentId = uuidv4();
  const insertPayment = getDb().prepare('INSERT INTO payments (id, user_id, plan_id, status, amount, currency) VALUES (?, ?, ?, ?, ?, ?)');
  insertPayment.run(paymentId, req.user.id, plan.id, 'succeeded', plan.amount, plan.currency);

  const nowIso = new Date().toISOString();
  const existing = getActiveSubscriptionForUser(req.user.id);
  const periodStart = existing && existing.current_period_end > nowIso ? existing.current_period_end : nowIso;
  const periodEnd = addIntervalToDate(periodStart, plan.interval, plan.interval_count);

  const upsert = getDb().prepare(`
    INSERT INTO subscriptions (user_id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end)
    VALUES (?, ?, 'active', ?, ?, 0)
    ON CONFLICT(user_id) DO UPDATE SET
      plan_id=excluded.plan_id,
      status='active',
      current_period_start=excluded.current_period_start,
      current_period_end=excluded.current_period_end,
      cancel_at_period_end=0,
      updated_at=datetime('now')
  `);
  upsert.run(req.user.id, plan.id, periodStart, periodEnd);

  const sub = getDb().prepare('SELECT * FROM subscriptions WHERE user_id = ?').get(req.user.id);
  res.status(201).json({ paymentId, subscription: sub });
});

router.post('/cancel', requireAuth, (req, res) => {
  const sub = getDb().prepare('SELECT * FROM subscriptions WHERE user_id = ?').get(req.user.id);
  if (!sub || sub.status !== 'active') {
    return res.status(400).json({ error: 'No active subscription' });
  }
  getDb().prepare('UPDATE subscriptions SET cancel_at_period_end = 1, updated_at = datetime(\'now\') WHERE user_id = ?').run(req.user.id);
  const updated = getDb().prepare('SELECT * FROM subscriptions WHERE user_id = ?').get(req.user.id);
  res.json({ subscription: updated });
});

router.post('/resume', requireAuth, (req, res) => {
  const sub = getDb().prepare('SELECT * FROM subscriptions WHERE user_id = ?').get(req.user.id);
  if (!sub || sub.status !== 'active' || !sub.cancel_at_period_end) {
    return res.status(400).json({ error: 'Subscription is not set to cancel' });
  }
  getDb().prepare('UPDATE subscriptions SET cancel_at_period_end = 0, updated_at = datetime(\'now\') WHERE user_id = ?').run(req.user.id);
  const updated = getDb().prepare('SELECT * FROM subscriptions WHERE user_id = ?').get(req.user.id);
  res.json({ subscription: updated });
});

module.exports = router;