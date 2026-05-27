// ╔═══════════════════════════════════════════════════════════╗
// ║         SANGAMSUTRA BACKEND SERVER                        ║
// ║         Sacred Thread of Union — sangamsutra.com          ║
// ║         Owner: Mithlesh Pal, Nowrozabad, Umaria MP        ║
// ║         VERSION: 2.0.0 - SECURE & PRODUCTION READY        ║
// ╚═══════════════════════════════════════════════════════════╝

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const logger = require('./utils/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Validate environment variables
const requiredEnvVars = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'FIREBASE_STORAGE_BUCKET',
  'ADMIN_SECRET_KEY',
  'ENCRYPTION_KEY',
  'JWT_SECRET'
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    logger.error(`❌ Missing environment variable: ${envVar}`);
    process.exit(1);
  }
}

const app = express();
const PORT = process.env.PORT || 5000;

// ── SECURITY MIDDLEWARE ───────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"]
    }
  },
  frameguard: { action: 'deny' },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: 'no-referrer' }
}));

// CORS configuration
const corsOrigins = (process.env.CORS_ORIGINS || 
  'https://sangamsutra.com,https://www.sangamsutra.com,http://localhost:3000,http://localhost:5173'
).split(',');

app.use(cors({
  origin: corsOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-admin-key', 'Authorization', 'X-Requested-With'],
  credentials: true,
  maxAge: 86400 // 24 hours
}));

// Rate limiting - General
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || 900000), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || 100),
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' // Skip health checks
});

app.use(limiter);

// ── BODY PARSING MIDDLEWARE ───────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── LOGGING MIDDLEWARE ────────────────────────────────────────
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  }
}));

// ── REQUEST ID MIDDLEWARE ────────────────────────────────────
app.use((req, res, next) => {
  req.id = require('crypto').randomUUID();
  res.setHeader('X-Request-ID', req.id);
  next();
});

// ── HEALTH CHECK ENDPOINTS ───────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    success: true,
    app: 'SangamSutra Backend',
    version: '2.0.0',
    status: 'Running',
    website: 'https://sangamsutra.com',
    owner: 'Mithlesh Pal',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      payments: '/api/payments',
      admin: '/api/admin'
    }
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// ── ROUTES ────────────────────────────────────────────────────
try {
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/payments', require('./routes/payments'));
  app.use('/api/admin', require('./routes/admin'));
  logger.info('✅ All routes loaded successfully');
} catch (err) {
  logger.error('❌ Error loading routes:', err.message);
  process.exit(1);
}

// ── 404 HANDLER ───────────────────────────────────────────────
app.use('*', notFoundHandler);

// ── GLOBAL ERROR HANDLER ──────────────────────────────────────
app.use(errorHandler);

// ── START SERVER ──────────────────────────────────────────────
const server = app.listen(PORT, () => {
  logger.info(`
╔═══════════════════════════════════════════╗
║  🕊️  SangamSutra Backend v2.0.0           ║
║  🔒 SECURE & PRODUCTION READY             ║
║  Port: ${PORT}                               ║
║  URL:  http://localhost:${PORT}              ║
║  App:  sangamsutra.com                    ║
╚═══════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

module.exports = app;
