// =============================================================
// SIMPLICOST — Express App
// =============================================================

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');

const { authLimiter, apiLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');

// Route imports
const authRoutes      = require('./routes/auth.routes');
const orgRoutes       = require('./routes/org.routes');
const partRoutes      = require('./routes/part.routes');
const bomRoutes       = require('./routes/bom.routes');
const routingRoutes   = require('./routes/routing.routes');
const versionRoutes   = require('./routes/version.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const lmeRoutes       = require('./routes/lme.routes');
const userRoutes      = require('./routes/user.routes');
const exportRoutes    = require('./routes/export.routes');

const app = express();

// ----------------------------------------------------------
// Security headers
// ----------------------------------------------------------
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// ----------------------------------------------------------
// CORS
// ----------------------------------------------------------
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:5173',
  'http://localhost:3000',
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Org-Id'],
}));

// ----------------------------------------------------------
// Body parsing + compression
// ----------------------------------------------------------
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ----------------------------------------------------------
// Logging
// ----------------------------------------------------------
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// ----------------------------------------------------------
// Health check (no auth, no rate limit)
// ----------------------------------------------------------
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    env: process.env.NODE_ENV,
  });
});

// ----------------------------------------------------------
// API Routes
// ----------------------------------------------------------
app.use('/api/auth',      authLimiter, authRoutes);
app.use('/api/users',     apiLimiter, userRoutes);
app.use('/api/orgs',      apiLimiter, orgRoutes);
app.use('/api/parts',     apiLimiter, partRoutes);
app.use('/api/bom',       apiLimiter, bomRoutes);
app.use('/api/routing',   apiLimiter, routingRoutes);
app.use('/api/versions',  apiLimiter, versionRoutes);
app.use('/api/analytics', apiLimiter, analyticsRoutes);
app.use('/api/lme',       apiLimiter, lmeRoutes);
app.use('/api/export',    apiLimiter, exportRoutes);

// ----------------------------------------------------------
// 404 + Error Handler (must be last)
// ----------------------------------------------------------
app.use(notFound);
app.use(errorHandler);

module.exports = app;
