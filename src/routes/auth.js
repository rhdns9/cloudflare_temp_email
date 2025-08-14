const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { issueToken, authenticateJWT, verifyPassword, hashPassword, selectUserWithPasswordByEmail } = require('../middleware/auth');

const router = Router();

const insertUser = db.prepare('INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)');
const selectUserByEmail = db.prepare('SELECT id FROM users WHERE email = ?');
const selectUserById = db.prepare('SELECT id, email, name, role, created_at FROM users WHERE id = ?');

function isValidEmail(email) {
  return /.+@.+\..+/.test(email);
}

router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'email and password are required' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'invalid email' });
    const exists = selectUserByEmail.get(email);
    if (exists) return res.status(409).json({ error: 'email already registered' });

    const pwHash = await hashPassword(password);
    const id = uuidv4();
    const createdAt = new Date().toISOString();
    insertUser.run(id, email, pwHash, name || null, 'user', createdAt);

    const user = selectUserById.get(id);
    const token = issueToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: 'failed to register' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'email and password are required' });

    const row = selectUserWithPasswordByEmail.get(email);
    if (!row) return res.status(401).json({ error: 'invalid credentials' });

    const ok = await verifyPassword(password, row.password_hash);
    if (!ok) return res.status(401).json({ error: 'invalid credentials' });

    const user = { id: row.id, email: row.email, name: row.name, role: row.role, created_at: row.created_at };
    const token = issueToken(user);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: 'failed to login' });
  }
});

router.get('/me', authenticateJWT, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;