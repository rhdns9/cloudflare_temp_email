const express = require('express');
const { requireAuth, requirePremium } = require('../middleware/auth');

const router = express.Router();

router.get('/content', requireAuth, requirePremium, (req, res) => {
  res.json({ message: 'Selamat! Anda memiliki akses premium.', tips: [
    'Fitur A: Analitik lanjutan',
    'Fitur B: Unduhan tanpa batas',
    'Fitur C: Tanpa iklan'
  ] });
});

module.exports = router;