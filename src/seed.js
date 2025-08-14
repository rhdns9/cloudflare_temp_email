const { v4: uuidv4 } = require('uuid');
const db = require('./db');
const { hashPassword } = require('./middleware/auth');

async function seed() {
  const now = new Date().toISOString();

  const adminEmail = 'admin@example.com';
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    const adminId = uuidv4();
    const pw = await hashPassword('admin123');
    db.prepare('INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(adminId, adminEmail, pw, 'Administrator', 'admin', now);
    // eslint-disable-next-line no-console
    console.log('Seeded admin user -> email: admin@example.com, password: admin123');
  }

  const plansCount = db.prepare('SELECT COUNT(1) as c FROM subscription_plans').get().c;
  if (!plansCount) {
    const planId = uuidv4();
    db.prepare('INSERT INTO subscription_plans (id, name, price_cents, interval_days, description, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
      .run(planId, 'Pro Bulanan', 49000, 30, 'Akses penuh fitur Pro selama 30 hari', now);
    // eslint-disable-next-line no-console
    console.log('Seeded default plan -> Pro Bulanan (Rp 49.000)');
  }

  process.exit(0);
}

seed();