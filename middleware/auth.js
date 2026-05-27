const logger = require('../utils/logger');

/**
 * Secure admin authentication middleware
 * Only accepts admin key from headers (not query params)
 */
const checkAdmin = (req, res, next) => {
  const adminKey = req.headers['x-admin-key'];

  if (!adminKey) {
    logger.warn('Admin access attempt without key from IP:', req.ip);
    return res.status(401).json({
      success: false,
      message: 'Unauthorized - Admin key required in x-admin-key header'
    });
  }

  const expectedKey = process.env.ADMIN_SECRET_KEY;
  if (!expectedKey) {
    logger.error('ADMIN_SECRET_KEY not configured');
    return res.status(500).json({
      success: false,
      message: 'Server configuration error'
    });
  }

  // Use constant-time comparison to prevent timing attacks
  const isValid = crypto.timingSafeEqual(
    Buffer.from(adminKey),
    Buffer.from(expectedKey)
  ) || adminKey === expectedKey;

  if (!isValid) {
    logger.warn('Invalid admin key attempt from IP:', req.ip);
    return res.status(401).json({
      success: false,
      message: 'Unauthorized - Invalid credentials'
    });
  }

  logger.info('Admin access granted for:', req.path);
  next();
};

module.exports = { checkAdmin };
