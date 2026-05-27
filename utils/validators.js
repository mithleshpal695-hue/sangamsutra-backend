const Joi = require('joi');

// Validation schemas
const schemas = {
  // Auth
  sendOtp: Joi.object({
    mobile: Joi.string().regex(/^[0-9]{10}$/).required().messages({
      'string.pattern.base': 'Mobile must be exactly 10 digits',
      'any.required': 'Mobile is required'
    })
  }),

  verifyOtp: Joi.object({
    mobile: Joi.string().regex(/^[0-9]{10}$/).required(),
    otp: Joi.string().regex(/^[0-9]{6}$/).required().messages({
      'string.pattern.base': 'OTP must be 6 digits'
    })
  }),

  adminLogin: Joi.object({
    password: Joi.string().min(8).required()
  }),

  // Users
  saveProfile: Joi.object({
    uid: Joi.string().required(),
    name: Joi.string().min(2).max(100),
    email: Joi.string().email(),
    mobile: Joi.string().regex(/^[0-9]{10}$/),
    gender: Joi.string().valid('male', 'female', 'other'),
    age: Joi.number().integer().min(18).max(80),
    religion: Joi.string().min(2).max(50),
    caste: Joi.string().min(2).max(50),
    education: Joi.string().min(2).max(100),
    occupation: Joi.string().min(2).max(100),
    state: Joi.string().min(2).max(100),
    district: Joi.string().min(2).max(100),
    bio: Joi.string().max(500),
    plan: Joi.string().valid('free', 'gold', 'platinum', 'diamond'),
    status: Joi.string().valid('active', 'inactive', 'blocked')
  }).min(2),

  // Payments
  savePayment: Joi.object({
    uid: Joi.string().required(),
    plan: Joi.string().valid('gold', 'platinum', 'diamond').required(),
    amount: Joi.number().integer().min(1).max(1000000).required(),
    utr: Joi.string().max(50),
    transactionId: Joi.string().max(100)
  }),

  confirmPayment: Joi.object({
    payId: Joi.string().required()
  }),

  // User status update
  updateUserStatus: Joi.object({
    status: Joi.string().valid('active', 'inactive', 'blocked').required()
  }),

  // Update user plan
  updateUserPlan: Joi.object({
    plan: Joi.string().valid('free', 'gold', 'platinum', 'diamond').required()
  }),

  // Interest
  sendInterest: Joi.object({
    fromUid: Joi.string().required(),
    toUid: Joi.string().required()
  })
};

/**
 * Validation middleware factory
 * @param {Joi.Schema} schema - Joi schema to validate against
 * @param {string} source - 'body', 'query', or 'params'
 */
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const data = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
    const { error, value } = schema.validate(data, { abortEarly: false });

    if (error) {
      const messages = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: messages
      });
    }

    // Replace data with validated value
    if (source === 'body') req.body = value;
    else if (source === 'query') req.query = value;
    else req.params = value;

    next();
  };
};

module.exports = { schemas, validate };
