const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const https = require('https');
const { db, FieldValue } = require('../firebase-admin');
const { validate, schemas } = require('../utils/validators');
const logger = require('../utils/logger');
const { OTP_EXPIRY_MINUTES, MAX_OTP_ATTEMPTS, ERROR_MESSAGES } = require('../utils/constants');
const rateLimit = require('express-rate-limit');

// OTP Rate limiting - 3 attempts per 5 minutes per mobile
const otpLimiter = rateLimit({
  windowMs: parseInt(process.env.OTP_RATE_LIMIT_WINDOW || 300000), // 5 minutes
  max: parseInt(process.env.OTP_RATE_LIMIT_MAX || 3),
  keyGenerator: (req) => req.body.mobile || req.ip,
  message: {
    success: false,
    message: 'Too many OTP requests. Please try again after 5 minutes.'
  },
  skip: (req) => req.path !== '/send-otp'
});

router.use(otpLimiter);

/**
 * Send OTP to mobile number
 * POST /api/auth/send-otp
 * Body: { mobile: "1234567890" }
 */
router.post('/send-otp', validate(schemas.sendOtp), async (req, res) => {
  try {
    const { mobile } = req.body;
    logger.info(`OTP request for mobile: ${mobile}`);

    // Generate cryptographically secure OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiry = Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000;

    // Save OTP to Firestore with expiry
    await db.collection('otps').doc(mobile).set({
      otp,
      expiry,
      mobile,
      attempts: 0,
      createdAt: FieldValue.serverTimestamp(),
      requestIp: req.ip
    });

    logger.info(`OTP saved for mobile: ${mobile}`);

    // Try to send via MSG91 if configured
    if (process.env.MSG91_AUTH_KEY && 
        process.env.MSG91_AUTH_KEY !== 'your_msg91_key_here' &&
        process.env.MSG91_TEMPLATE_ID) {
      const url = `https://api.msg91.com/api/v5/otp?template_id=${process.env.MSG91_TEMPLATE_ID}&mobile=91${mobile}&authkey=${process.env.MSG91_AUTH_KEY}&otp=${otp}`;
      
      https.get(url, (response) => {
        logger.info(`MSG91 SMS sent to ${mobile}`, { status: response.statusCode });
      }).on('error', (e) => {
        logger.error('MSG91 SMS failed:', e.message);
        // Still return success - user can retry
      });

      res.json({
        success: true,
        message: `OTP sent to +91${mobile}`,
        expiresIn: OTP_EXPIRY_MINUTES * 60
      });
    } else {
      // Development/Demo mode
      logger.warn(`Demo OTP for ${mobile}: ${otp} (DEVELOPMENT MODE)`);
      res.json({
        success: true,
        message: process.env.NODE_ENV === 'production' 
          ? `OTP sent to +91${mobile}` 
          : `OTP sent (Demo: ${otp})`,
        expiresIn: OTP_EXPIRY_MINUTES * 60,
        ...(process.env.NODE_ENV !== 'production' && { demo_otp: otp })
      });
    }
  } catch (error) {
    logger.error('Send OTP error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SMS_FAILED
    });
  }
});

/**
 * Verify OTP
 * POST /api/auth/verify-otp
 * Body: { mobile: "1234567890", otp: "123456" }
 */
router.post('/verify-otp', validate(schemas.verifyOtp), async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    logger.info(`OTP verification attempt for mobile: ${mobile}`);

    const snap = await db.collection('otps').doc(mobile).get();
    
    if (!snap.exists) {
      logger.warn(`OTP not found for mobile: ${mobile}`);
      return res.status(400).json({
        success: false,
        message: ERROR_MESSAGES.OTP_EXPIRED
      });
    }

    const data = snap.data();

    // Check expiry
    if (Date.now() > data.expiry) {
      await db.collection('otps').doc(mobile).delete();
      logger.warn(`OTP expired for mobile: ${mobile}`);
      return res.status(400).json({
        success: false,
        message: ERROR_MESSAGES.OTP_EXPIRED
      });
    }

    // Check attempts
    if (data.attempts >= MAX_OTP_ATTEMPTS) {
      await db.collection('otps').doc(mobile).delete();
      logger.warn(`Max OTP attempts exceeded for mobile: ${mobile}`);
      return res.status(400).json({
        success: false,
        message: ERROR_MESSAGES.OTP_ATTEMPTS_EXCEEDED
      });
    }

    // Verify OTP using constant-time comparison
    const isValidOtp = crypto.timingSafeEqual(
      Buffer.from(otp),
      Buffer.from(data.otp)
    );

    if (!isValidOtp) {
      // Increment attempts
      await db.collection('otps').doc(mobile).update({
        attempts: FieldValue.increment(1)
      });
      logger.warn(`Invalid OTP for mobile: ${mobile}`);
      return res.status(400).json({
        success: false,
        message: ERROR_MESSAGES.OTP_INVALID
      });
    }

    // OTP verified - delete it
    await db.collection('otps').doc(mobile).delete();

    // Check if user exists
    const userSnap = await db.collection('users')
      .where('mobile', '==', mobile)
      .limit(1)
      .get();

    if (!userSnap.empty) {
      const user = userSnap.docs[0].data();
      
      // Check if user is blocked
      if (user.status === 'blocked') {
        logger.warn(`Blocked user attempting login: ${mobile}`);
        return res.status(403).json({
          success: false,
          message: ERROR_MESSAGES.USER_BLOCKED
        });
      }

      logger.info(`Existing user logged in: ${mobile}`);
      return res.json({
        success: true,
        isNew: false,
        uid: userSnap.docs[0].id,
        user: {
          id: userSnap.docs[0].id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          plan: user.plan,
          status: user.status
        }
      });
    }

    // New user - generate UID
    const uid = `ss_${mobile}_${Date.now()}`;
    logger.info(`New user registration: ${mobile}`);
    
    res.json({
      success: true,
      isNew: true,
      uid,
      message: 'Please complete your profile'
    });
  } catch (error) {
    logger.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

/**
 * Admin login
 * POST /api/auth/admin-login
 * Body: { password: "admin_password" }
 */
router.post('/admin-login', validate(schemas.adminLogin), async (req, res) => {
  try {
    const { password } = req.body;
    const expectedPassword = process.env.ADMIN_SECRET_KEY;

    // Use constant-time comparison
    const isValid = crypto.timingSafeEqual(
      Buffer.from(password),
      Buffer.from(expectedPassword)
    );

    if (!isValid) {
      logger.warn('Invalid admin login attempt from IP:', req.ip);
      return res.status(401).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    logger.info('Admin login successful from IP:', req.ip);
    res.json({
      success: true,
      role: 'admin',
      message: 'Admin login successful'
    });
  } catch (error) {
    logger.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.SERVER_ERROR
    });
  }
});

module.exports = router;
