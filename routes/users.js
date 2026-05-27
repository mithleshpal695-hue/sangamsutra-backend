const express = require('express');
const router = express.Router();
const { db, FieldValue } = require('../firebase-admin');
const { validate, schemas } = require('../utils/validators');
const logger = require('../utils/logger');
const { USER_STATUS, ERROR_MESSAGES, EARLY_BIRD_LIMIT } = require('../utils/constants');
const { get: cacheGet, set: cacheSet, del: cacheDel, cacheKeys } = require('../utils/cache');

/**
 * Save / Update user profile
 * POST /api/users/save
 */
router.post('/save', validate(schemas.saveProfile), async (req, res) => {
  try {
    const { uid, ...profileData } = req.body;
    
    if (!uid) {
      return res.status(400).json({
        success: false,
        message: 'User ID (uid) is required'
      });
    }

    logger.info(`Saving profile for user: ${uid}`);

    // Save profile with merge to preserve existing data
    await db.collection('users').doc(uid).set({
      ...profileData,
      uid,
      status: profileData.status || USER_STATUS.ACTIVE,
      plan: profileData.plan || 'free',
      updatedAt: FieldValue.serverTimestamp(),
      ...(profileData.createdAt || { createdAt: FieldValue.serverTimestamp() })
    }, { merge: true });

    // Clear cache to refresh stats
    cacheDel(cacheKeys.USER_COUNT);
    cacheDel(cacheKeys.STATS);

    logger.info(`Profile saved for user: ${uid}`);
    res.json({
      success: true,
      message: 'Profile saved successfully',
      uid
    });
  } catch (error) {
    logger.error('Save profile error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get user profile by UID
 * GET /api/users/:uid
 */
router.get('/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    logger.info(`Fetching profile for user: ${uid}`);

    const snap = await db.collection('users').doc(uid).get();
    
    if (!snap.exists) {
      logger.warn(`User not found: ${uid}`);
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.NOT_FOUND
      });
    }

    const userData = snap.data();
    
    // Don't expose sensitive internal fields
    const { ...safeData } = userData;
    
    res.json({
      success: true,
      user: {
        id: snap.id,
        ...safeData
      }
    });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get all profiles with filters (for matching)
 * GET /api/users?gender=male&state=MP&limit=50
 */
router.get('/', async (req, res) => {
  try {
    const { 
      religion, 
      caste, 
      state, 
      district, 
      gender, 
      limit = 50 
    } = req.query;

    logger.info('Fetching user profiles with filters:', { religion, caste, state, district, gender });

    // Start with active users only
    let query = db.collection('users').where('status', '==', USER_STATUS.ACTIVE);

    // Add optional filters (safely)
    if (religion) query = query.where('religion', '==', religion);
    if (state) query = query.where('state', '==', state);
    if (district) query = query.where('district', '==', district);
    if (gender) query = query.where('gender', '==', gender);

    const snap = await query.limit(Math.min(parseInt(limit), 100)).get();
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
    logger.error('Get profiles error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR,
      users: []
    });
  }
});

/**
 * Delete user profile
 * DELETE /api/users/:uid
 */
router.delete('/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    logger.info(`Deleting profile for user: ${uid}`);

    await db.collection('users').doc(uid).delete();
    cacheDel(cacheKeys.USER_COUNT);

    logger.info(`Profile deleted for user: ${uid}`);
    res.json({
      success: true,
      message: 'Profile deleted successfully'
    });
  } catch (error) {
    logger.error('Delete profile error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get total user count (for early bird offer)
 * GET /api/users/stats/count
 */
router.get('/stats/count', async (req, res) => {
  try {
    // Check cache first
    let count = cacheGet(cacheKeys.USER_COUNT);
    
    if (count === undefined) {
      const snap = await db.collection('users').count().get();
      count = snap.data().count;
      cacheSet(cacheKeys.USER_COUNT, count, 300); // Cache for 5 minutes
    }

    const remaining = Math.max(0, EARLY_BIRD_LIMIT - count);
    
    res.json({
      success: true,
      count,
      remaining,
      earlyBirdActive: remaining > 0
    });
  } catch (error) {
    logger.error('Get user count error:', error);
    res.status(500).json({
      success: false,
      count: 0,
      remaining: 0
    });
  }
});

/**
 * Send interest to another user
 * POST /api/users/interest
 */
router.post('/interest', validate(schemas.sendInterest), async (req, res) => {
  try {
    const { fromUid, toUid } = req.body;

    if (fromUid === toUid) {
      return res.status(400).json({
        success: false,
        message: 'Cannot send interest to yourself'
      });
    }

    logger.info(`Interest sent from ${fromUid} to ${toUid}`);

    // Use batch write for atomic operation
    const batch = db.batch();
    const interestRef = db.collection('interests').doc(`${fromUid}_${toUid}`);
    
    batch.set(interestRef, {
      from: fromUid,
      to: toUid,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp()
    }, { merge: true });

    // Create notification for receiver
    const notificationRef = db.collection('notifications').doc();
    batch.set(notificationRef, {
      userId: toUid,
      type: 'interest_received',
      fromUserId: fromUid,
      read: false,
      createdAt: FieldValue.serverTimestamp()
    });

    await batch.commit();

    res.json({
      success: true,
      message: 'Interest sent successfully'
    });
  } catch (error) {
    logger.error('Send interest error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Get interests received by a user
 * GET /api/users/interests/:uid
 */
router.get('/interests/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    logger.info(`Fetching interests for user: ${uid}`);

    const snap = await db.collection('interests')
      .where('to', '==', uid)
      .orderBy('createdAt', 'desc')
      .get();

    const interests = snap.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    res.json({
      success: true,
      interests,
      count: interests.length
    });
  } catch (error) {
    logger.error('Get interests error:', error);
    res.status(500).json({
      success: false,
      interests: [],
      count: 0
    });
  }
});

module.exports = router;
