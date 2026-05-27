const PLANS = {
  FREE: 'free',
  GOLD: 'gold',
  PLATINUM: 'platinum',
  DIAMOND: 'diamond'
};

const USER_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  BLOCKED: 'blocked'
};

const PAYMENT_STATUS = {
  PENDING: 'pending_verification',
  CONFIRMED: 'confirmed',
  FAILED: 'failed',
  REFUNDED: 'refunded'
};

const INTEREST_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected'
};

const EARLY_BIRD_LIMIT = 500;
const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 3;

const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Unauthorized access',
  INVALID_INPUT: 'Invalid input provided',
  NOT_FOUND: 'Resource not found',
  ALREADY_EXISTS: 'Resource already exists',
  SERVER_ERROR: 'Internal server error',
  OTP_EXPIRED: 'OTP has expired',
  OTP_INVALID: 'Invalid OTP',
  OTP_ATTEMPTS_EXCEEDED: 'Too many OTP attempts. Please try again later.',
  SMS_FAILED: 'Failed to send SMS',
  USER_BLOCKED: 'User account is blocked'
};

module.exports = {
  PLANS,
  USER_STATUS,
  PAYMENT_STATUS,
  INTEREST_STATUS,
  EARLY_BIRD_LIMIT,
  OTP_EXPIRY_MINUTES,
  MAX_OTP_ATTEMPTS,
  ERROR_MESSAGES
};
