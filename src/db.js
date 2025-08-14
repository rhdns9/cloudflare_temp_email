const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATABASE_URL = process.env.DATABASE_URL || path.join(process.cwd(), 'data', 'app.db');

let db;

function initializeDatabase() {
  const dataDir = path.dirname(DATABASE_URL);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  db = new Database(DATABASE_URL);
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      interval TEXT NOT NULL,
      interval_count INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      plan_id TEXT NOT NULL,
      status TEXT NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      plan_id TEXT NOT NULL,
      status TEXT NOT NULL,
      current_period_start TEXT NOT NULL,
      current_period_end TEXT NOT NULL,
      cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT
    );
  `);

  seedPlans();
}

function seedPlans() {
  const countStmt = getDb().prepare('SELECT COUNT(*) as count FROM plans');
  const { count } = countStmt.get();
  if (count === 0) {
    const insert = getDb().prepare('INSERT INTO plans (id, name, amount, currency, interval, interval_count) VALUES (?, ?, ?, ?, ?, ?)');
    insert.run('free', 'Free', 0, 'IDR', 'forever', 1);
    insert.run('premium_monthly', 'Premium Monthly', 49900, 'IDR', 'month', 1);
    insert.run('premium_yearly', 'Premium Yearly', 499000, 'IDR', 'year', 1);
  }
}

function getDb() {
  if (!db) {
    initializeDatabase();
  }
  return db;
}

function getActiveSubscriptionForUser(userId) {
  const stmt = getDb().prepare(`
    SELECT * FROM subscriptions
    WHERE user_id = ? AND status = 'active'
    ORDER BY datetime(current_period_end) DESC
    LIMIT 1
  `);
  const sub = stmt.get(userId);
  if (!sub) return null;
  const nowIso = new Date().toISOString();
  if (sub.current_period_end <= nowIso) {
    return null;
  }
  return sub;
}

function addIntervalToDate(startDateIso, interval, count) {
  const date = new Date(startDateIso);
  if (interval === 'month') {
    date.setMonth(date.getMonth() + count);
  } else if (interval === 'year') {
    date.setFullYear(date.getFullYear() + count);
  } else {
    date.setDate(date.getDate() + 36500);
  }
  return date.toISOString();
}

module.exports = {
  initializeDatabase,
  getDb,
  getActiveSubscriptionForUser,
  addIntervalToDate
};