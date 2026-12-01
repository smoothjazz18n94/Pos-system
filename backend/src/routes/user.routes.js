const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');

router.get('/', authenticate, authorize('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const { branchId } = req.query;
    const where = {};
    if (req.user.role === 'MANAGER') where.branchId = req.user.branchId;
    else if (branchId) where.branchId = branchId;

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, isActive: true, branchId: true, lastLogin: true, createdAt: true,
        branch: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: users });
  } catch (err) { next(err); }
});

router.put('/:id', authenticate, async (req, res, next) => {
  try {
    if (req.user.id !== req.params.id && !['ADMIN', 'MANAGER'].includes(req.user.role)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const { password, role, firstName, lastName, email, isActive, branchId } = req.body;
    if (role && req.user.role !== 'ADMIN') throw new AppError('Only admin can change roles', 403, 'FORBIDDEN');

    // Only these fields can be changed. Before, any field in the request body was
    // written straight to the database (even refreshToken or isActive on yourself).
    const updateData = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (['ADMIN', 'MANAGER'].includes(req.user.role)) {
      if (email) updateData.email = String(email).toLowerCase();
      if (isActive !== undefined) updateData.isActive = Boolean(isActive);
      if (branchId) updateData.branchId = branchId; // an empty branch is ignored, not saved
    }
    if (role && req.user.role === 'ADMIN') updateData.role = role;
    if (password) {
      if (process.env.DEMO_MODE === 'true' && req.user.role === 'CASHIER') {
        throw new AppError('The demo cashier password cannot be changed.', 403, 'DEMO_LOCKED');
      }
      if (String(password).length < 8) {
        throw new AppError('Password must be at least 8 characters', 400, 'VALIDATION_ERROR');
      }
      updateData.password = await bcrypt.hash(password, 12);
    }
    // A new password or a deactivation ends that user's saved sign-in.
    if (updateData.password || updateData.isActive === false) updateData.refreshToken = null;

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: updateData,
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, isActive: true, branchId: true,
      },
    });
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });
    res.json({ success: true, message: 'User deactivated' });
  } catch (err) { next(err); }
});

module.exports = router;
