const { Router } = require('express');
const { authenticateJWT } = require('../middleware/auth');
const { requireActiveSubscription } = require('../middleware/subscription');

const router = Router();

router.get('/protected', authenticateJWT, requireActiveSubscription, (req, res) => {
  res.json({
    ok: true,
    message: 'Anda memiliki akses ke fitur aplikasi berlangganan aktif',
    expires_at: req.subscription.expires_at
  });
});

module.exports = router;