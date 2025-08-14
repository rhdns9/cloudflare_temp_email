const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticateJWT, requireRole } = require('../middleware/auth');

const router = Router();

const insertPlan = db.prepare('INSERT INTO subscription_plans (id, name, price_cents, interval_days, description, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)');
const selectActivePlans = db.prepare('SELECT id, name, price_cents, interval_days, description, is_active, created_at FROM subscription_plans WHERE is_active = 1 ORDER BY created_at DESC');
const selectAllPlans = db.prepare('SELECT id, name, price_cents, interval_days, description, is_active, created_at FROM subscription_plans ORDER BY created_at DESC');
const selectPlanById = db.prepare('SELECT id, name, price_cents, interval_days, description, is_active, created_at FROM subscription_plans WHERE id = ?');
const updatePlan = db.prepare('UPDATE subscription_plans SET name = COALESCE(?, name), price_cents = COALESCE(?, price_cents), interval_days = COALESCE(?, interval_days), description = COALESCE(?, description), is_active = COALESCE(?, is_active) WHERE id = ?');
const deactivatePlan = db.prepare('UPDATE subscription_plans SET is_active = 0 WHERE id = ?');

router.post('/', authenticateJWT, requireRole('admin'), (req, res) => {
  try {
    const { name, priceCents, intervalDays, description } = req.body || {};
    if (!name || typeof priceCents !== 'number' || typeof intervalDays !== 'number') {
      return res.status(400).json({ error: 'name, priceCents (number), intervalDays (number) required' });
    }
    const id = uuidv4();
    const createdAt = new Date().toISOString();
    insertPlan.run(id, name, Math.round(priceCents), Math.round(intervalDays), description || null, createdAt);
    const plan = selectPlanById.get(id);
    res.status(201).json({ plan });
  } catch (err) {
    res.status(500).json({ error: 'failed to create plan' });
  }
});

router.get('/', (req, res) => {
  const isAdminAll = req.query.all === '1';
  const plans = isAdminAll ? selectAllPlans.all() : selectActivePlans.all();
  res.json({ plans });
});

router.patch('/:id', authenticateJWT, requireRole('admin'), (req, res) => {
  try {
    const { id } = req.params;
    const { name, priceCents, intervalDays, description, isActive } = req.body || {};
    const plan = selectPlanById.get(id);
    if (!plan) return res.status(404).json({ error: 'plan not found' });
    updatePlan.run(
      name ?? null,
      typeof priceCents === 'number' ? Math.round(priceCents) : null,
      typeof intervalDays === 'number' ? Math.round(intervalDays) : null,
      description ?? null,
      typeof isActive === 'number' ? isActive : (typeof isActive === 'boolean' ? (isActive ? 1 : 0) : null),
      id
    );
    const updated = selectPlanById.get(id);
    res.json({ plan: updated });
  } catch (err) {
    res.status(500).json({ error: 'failed to update plan' });
  }
});

router.delete('/:id', authenticateJWT, requireRole('admin'), (req, res) => {
  try {
    const { id } = req.params;
    const plan = selectPlanById.get(id);
    if (!plan) return res.status(404).json({ error: 'plan not found' });
    deactivatePlan.run(id);
    const updated = selectPlanById.get(id);
    res.json({ plan: updated });
  } catch (err) {
    res.status(500).json({ error: 'failed to delete plan' });
  }
});

module.exports = router;