const express = require('express');
const router = express.Router();
const { db, FieldValue } = require('../firebase-admin');
const { validate, schemas } = require('../utils/validators');
const logger = require('../utils/logger');
const { USER_STATUS, ERROR_MESSAGES, PAYMENT_STATUS } = require('../utils/constants');
const { checkAdmin } = require('../middleware/auth');
const { get: cacheGet, set: cacheSet, del: cacheDel, cacheKeys } = require('../utils/cache');

// Apply admin check to all routes
router.use(checkAdmin);

/**
 * Dashboard statistics
 * GET /api/admin/stats
 */
router.get('/stats', async (req, res) => {
  try {
    logger.info('Admin fetching dashboard stats');

    // Check cache first
    let stats = cacheGet(cacheKeys.STATS);
    if (stats) {
      logger.info('Returning cached stats');
      return res.json({ success: true, stats });
    }

    // Fetch data in parallel
    const [usersSnap, paymentsSnap] = await Promise.all([
      db.collection('users').get(),
      db.collection('payments').get()
    ]);

    const users = usersSnap.docs.map(d => d.data());
    const payments = paymentsSnap.docs.map(d => d.data());

    stats = {
      totalUsers: users.length,
      activeUsers: users.filter(u => u.status === USER_STATUS.ACTIVE).length,
      blockedUsers: users.filter(u => u.status === USER_STATUS.BLOCKED).length,
      inactiveUsers: users.filter(u => u.status === USER_STATUS.INACTIVE).length,
      premiumUsers: users.filter(u => u.plan && u.plan !== 'free').length,
      freeUsers: users.filter(u => u.plan === 'free').length,
      totalRevenue: payments
        .filter(p => p.status === PAYMENT_STATUS.CONFIRMED)
        .reduce((sum, p) => sum + (p.amount || 0), 0),
      pendingPayments: payments.filter(p => p.status === PAYMENT_STATUS.PENDING).length,
      confirmedPayments: payments.filter(p => p.status === PAYMENT_STATUS.CONFIRMED).length,
      todayRegistrations: users.filter(u => {
        const createdAt = u.createdAt?.toDate?.() || new Date(u.createdAt);
        const today = new Date();
        return createdAt.toDateString() === today.toDateString();
      }).length,
      lastUpdated: new Date().toISOString()
    };

    // Cache for 5 minutes
    cacheSet(cacheKeys.STATS, stats, 300);

    res.json({ success: true, stats });
  } catch (error) {
    logger.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get all users
 * GET /api/admin/users
 */
router.get('/users', async (req, res) => {
  try {
    const { limit = 50, status } = req.query;
    logger.info('Admin fetching users', { limit, status });

    let query = db.collection('users');
    if (status && ['active', 'inactive', 'blocked'].includes(status)) {
      query = query.where('status', '==', status);
    }

    const snap = await query
      .orderBy('createdAt', 'desc')
      .limit(Math.min(parseInt(limit), 100))
      .get();

    const users = snap.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    res.json({
      success: true,
      users,
      total: users.length
    });
  } catch (error) {
    logger.error('Get all users error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR,
      users: [],
      total: 0
    });
  }
});

/**
 * Update user status (block/unblock/inactive)
 * POST /api/admin/users/:uid/status
 */
router.post('/users/:uid/status', validate(schemas.updateUserStatus), async (req, res) => {
  try {
    const { uid } = req.params;
    const { status } = req.body;

    logger.info(`Admin updating user ${uid} status to ${status}`);

    // Verify user exists
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.NOT_FOUND
      });
    }

    // Update user with audit
    const batch = db.batch();
    const userRef = db.collection('users').doc(uid);
    batch.update(userRef, {
      status,
      updatedAt: FieldValue.serverTimestamp()
    });

    // Log action
    const auditRef = db.collection('audit_logs').doc();
    batch.set(auditRef, {
      action: 'user_status_updated',
      userId: uid,
      newStatus: status,
      timestamp: FieldValue.serverTimestamp()
    });

    await batch.commit();
    cacheDel(cacheKeys.STATS);

    logger.info(`User ${uid} status updated to ${status}`);
    res.json({
      success: true,
      message: `User ${status} successfully`
    });
  } catch (error) {
    logger.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Delete user
 * DELETE /api/admin/users/:uid
 */
router.delete('/users/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    logger.info(`Admin deleting user: ${uid}`);

    // Verify user exists
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.NOT_FOUND
      });
    }

    // Use batch to delete related data
    const batch = db.batch();
    const userRef = db.collection('users').doc(uid);
    batch.delete(userRef);

    // Delete interests
    const interestsSnap = await db.collection('interests')
      .where('from', '==', uid).get();
    interestsSnap.docs.forEach(doc => batch.delete(doc.ref));

    // Log deletion
    const auditRef = db.collection('audit_logs').doc();
    batch.set(auditRef, {
      action: 'user_deleted',
      userId: uid,
      timestamp: FieldValue.serverTimestamp()
    });

    await batch.commit();
    cacheDel(cacheKeys.STATS);
    cacheDel(cacheKeys.USER_COUNT);

    logger.info(`User ${uid} deleted successfully`);
    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    logger.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Update user plan manually
 * POST /api/admin/users/:uid/plan
 */
router.post('/users/:uid/plan', validate(schemas.updateUserPlan), async (req, res) => {
  try {
    const { uid } = req.params;
    const { plan } = req.body;

    logger.info(`Admin updating user ${uid} plan to ${plan}`);

    // Verify user exists
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.NOT_FOUND
      });
    }

    // Use batch for atomic update
    const batch = db.batch();
    const userRef = db.collection('users').doc(uid);
    batch.update(userRef, {
      plan,
      planActivatedAt: FieldValue.serverTimestamp(),
      planActivatedBy: 'admin'
    });

    // Log action
    const auditRef = db.collection('audit_logs').doc();
    batch.set(auditRef, {
      action: 'plan_updated',
      userId: uid,
      newPlan: plan,
      timestamp: FieldValue.serverTimestamp()
    });

    await batch.commit();
    cacheDel(cacheKeys.STATS);

    logger.info(`User ${uid} plan updated to ${plan}`);
    res.json({
      success: true,
      message: `Plan updated to ${plan} successfully`
    });
  } catch (error) {
    logger.error('Update plan error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get all payments
 * GET /api/admin/payments
 */
router.get('/payments', async (req, res) => {
  try {
    const { status } = req.query;
    logger.info('Admin fetching payments', { status });

    let query = db.collection('payments');
    if (status && Object.values(PAYMENT_STATUS).includes(status)) {
      query = query.where('status', '==', status);
    }

    const snap = await query
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    const payments = snap.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    const revenue = payments
      .filter(p => p.status === PAYMENT_STATUS.CONFIRMED)
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      success: true,
      payments,
      total: payments.length,
      revenue
    });
  } catch (error) {
    logger.error('Get payments error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR,
      payments: [],
      total: 0,
      revenue: 0
    });
  }
});

/**
 * Get broadcast list for WhatsApp campaigns
 * GET /api/admin/broadcast-list?plan=gold
 */
router.get('/broadcast-list', async (req, res) => {
  try {
    const { plan = 'free' } = req.query;
    logger.info('Admin fetching broadcast list for plan:', plan);

    const snap = await db.collection('users')
      .where('plan', '==', plan)
      .where('status', '==', USER_STATUS.ACTIVE)
      .get();

    const contacts = snap.docs.map(d => {
      const data = d.data();
      return {
        name: data.name || 'N/A',
        mobile: data.mobile,
        plan: data.plan,
        district: data.district || 'N/A'
      };
    });

    logger.info(`Broadcast list fetched: ${contacts.length} contacts`);
    res.json({
      success: true,
      contacts,
      total: contacts.length
    });
  } catch (error) {
    logger.error('Get broadcast list error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR,
      contacts: [],
      total: 0
    });
  }
});

module.exports = router;
