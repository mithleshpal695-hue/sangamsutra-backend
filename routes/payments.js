const express = require('express');
const router = express.Router();
const { db, FieldValue } = require('../firebase-admin');
const { v4: uuidv4 } = require('uuid');
const { validate, schemas } = require('../utils/validators');
const logger = require('../utils/logger');
const { PAYMENT_STATUS, ERROR_MESSAGES } = require('../utils/constants');
const { checkAdmin } = require('../middleware/auth');
const { get: cacheGet, set: cacheSet, del: cacheDel, cacheKeys } = require('../utils/cache');

/**
 * Save payment record
 * POST /api/payments/save
 */
router.post('/save', validate(schemas.savePayment), async (req, res) => {
  try {
    const { uid, plan, amount, utr, transactionId } = req.body;

    logger.info(`Payment record created for user: ${uid}, plan: ${plan}, amount: ${amount}`);

    const payId = uuidv4();
    
    await db.collection('payments').doc(payId).set({
      id: payId,
      uid,
      plan,
      amount,
      utr: utr || '',
      transactionId: transactionId || '',
      status: PAYMENT_STATUS.PENDING,
      createdAt: FieldValue.serverTimestamp()
    });

    // Clear revenue cache
    cacheDel(cacheKeys.REVENUE);

    logger.info(`Payment record saved with ID: ${payId}`);
    res.json({
      success: true,
      paymentId: payId,
      message: 'Payment recorded successfully'
    });
  } catch (error) {
    logger.error('Save payment error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Confirm/Verify payment (Admin only)
 * POST /api/payments/confirm/:payId
 */
router.post('/confirm/:payId', checkAdmin, async (req, res) => {
  try {
    const { payId } = req.params;
    logger.info(`Admin confirming payment: ${payId}`);

    const paySnap = await db.collection('payments').doc(payId).get();
    
    if (!paySnap.exists) {
      logger.warn(`Payment not found: ${payId}`);
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.NOT_FOUND
      });
    }

    const payment = paySnap.data();

    // Use batch to ensure atomic updates
    const batch = db.batch();

    // Update payment status
    const paymentRef = db.collection('payments').doc(payId);
    batch.update(paymentRef, {
      status: PAYMENT_STATUS.CONFIRMED,
      confirmedAt: FieldValue.serverTimestamp(),
      confirmedBy: req.headers['x-admin-key'] ? 'admin' : 'system'
    });

    // Update user plan
    const userRef = db.collection('users').doc(payment.uid);
    batch.update(userRef, {
      plan: payment.plan,
      planActivatedAt: FieldValue.serverTimestamp(),
      planActivatedBy: 'admin'
    });

    // Create audit log
    const auditRef = db.collection('audit_logs').doc();
    batch.set(auditRef, {
      action: 'payment_confirmed',
      paymentId: payId,
      userId: payment.uid,
      plan: payment.plan,
      amount: payment.amount,
      timestamp: FieldValue.serverTimestamp()
    });

    await batch.commit();

    // Clear cache
    cacheDel(cacheKeys.REVENUE);
    cacheDel(cacheKeys.STATS);

    logger.info(`Payment confirmed: ${payId}, user plan updated to: ${payment.plan}`);
    res.json({
      success: true,
      message: 'Payment confirmed and plan activated successfully'
    });
  } catch (error) {
    logger.error('Confirm payment error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get all payments (Admin only)
 * GET /api/payments/all
 */
router.get('/all', checkAdmin, async (req, res) => {
  try {
    logger.info('Admin fetching all payments');

    const snap = await db.collection('payments')
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    const payments = snap.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    // Calculate revenue from confirmed payments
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
    logger.error('Get all payments error:', error);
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
 * Get payment by ID (Admin only)
 * GET /api/payments/:payId
 */
router.get('/:payId', checkAdmin, async (req, res) => {
  try {
    const { payId } = req.params;
    logger.info(`Fetching payment: ${payId}`);

    const snap = await db.collection('payments').doc(payId).get();

    if (!snap.exists) {
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.NOT_FOUND
      });
    }

    res.json({
      success: true,
      payment: {
        id: snap.id,
        ...snap.data()
      }
    });
  } catch (error) {
    logger.error('Get payment error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

module.exports = router;
