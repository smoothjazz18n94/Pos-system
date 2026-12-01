const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const { AppError } = require('../middleware/errorHandler');
const { validate } = require('../middleware/validate.middleware');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const authService = require('../services/auth.service');

// Public portfolio = anyone can try to guess the admin password, so sign-in gets a
// tighter limit than the rest of the API (per visitor IP).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many sign-in attempts. Try again in 15 minutes.', code: 'RATE_LIMITED' },
});

router.post('/login',
  loginLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const result = await authService.login(req.body.email, req.body.password);
      res.json({ success: true, data: result });
    } catch (err) { next(err); }
  }
);

router.post('/refresh',
  [body('refreshToken').notEmpty(), validate],
  async (req, res, next) => {
    try {
      const tokens = await authService.refreshAccessToken(req.body.refreshToken);
      res.json({ success: true, data: tokens });
    } catch (err) { next(err); }
  }
);

router.post('/logout', authenticate, async (req, res, next) => {
  try {
    await authService.logout(req.user.id);
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) { next(err); }
});

router.post('/register',
  authenticate,
  authorize('ADMIN'),
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
    body('role').isIn(['ADMIN', 'MANAGER', 'CASHIER']),
    validate,
  ],
  async (req, res, next) => {
    try {
      // The Users form can send an empty branch; fall back to the creator's branch.
      const branchId = req.body.branchId || req.user.branchId || null;
      const user = await authService.createUser({ ...req.body, branchId });
      res.status(201).json({ success: true, data: user });
    } catch (err) { next(err); }
  }
);

router.post('/change-password',
  authenticate,
  [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
    body('newPassword').custom((value, { req }) => value !== req.body.currentPassword)
      .withMessage('New password must be different from the current one'),
    validate,
  ],
  async (req, res, next) => {
    try {
      // On the public demo, visitors share the cashier account: they must not lock each other out.
      if (process.env.DEMO_MODE === 'true' && req.user.role === 'CASHIER') {
        throw new AppError('The demo cashier password cannot be changed.', 403, 'DEMO_LOCKED');
      }
      const tokens = await authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
      res.json({ success: true, data: tokens });
    } catch (err) { next(err); }
  }
);

router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, data: req.user });
});

module.exports = router;
