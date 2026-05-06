const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const prisma = require('./src/lib/prisma');
const errorHandler = require('./middleware/error.middleware');
const { apiLimiter } = require('./middleware/rateLimiter.middleware');
const pool = require('./config/db');
// Import routes
const authRoutes = require('./auth/auth.routes');
const facultyRoutes = require('./routes/faculty.routes');
const publicationsRoutes = require('./routes/publications.routes');
const patentsRoutes = require('./routes/patents.routes');
const ipAssetsRoutes = require('./routes/ipAssets.routes');
const projectsRoutes = require('./routes/projects.routes');
const labsRoutes = require('./routes/labs.routes');
const consultancyRoutes = require('./routes/consultancy.routes');
const materialsRoutes = require('./routes/materials.routes');
const awardsRoutes = require('./routes/awards.routes');
const studentProjectsRoutes = require('./routes/studentProjects.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const googleAuthRoutes = require('./auth/google.routes');

const app = express();
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const normalizeOrigin = (origin) => origin?.replace(/\/+$/, '');
const parseAllowedOrigins = (value) => value
  .split(',')
  .map((origin) => origin.trim())
  .map((origin) => normalizeOrigin(origin))
  .filter(Boolean);
const allowedOrigins = process.env.CORS_ORIGIN
  ? parseAllowedOrigins(process.env.CORS_ORIGIN)
  : ['http://localhost:8080', 'http://localhost:5173'];

const parseTrustProxy = (value) => {
  if (value === undefined || value === null || value === '') {
    return 1;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === 'true') {
    return true;
  }

  if (normalized === 'false') {
    return false;
  }

  if (/^\d+$/.test(normalized)) {
    return Number.parseInt(normalized, 10);
  }

  return value;
};

const getStartupErrorMessage = (error) => {
  if (!error) {
    return 'Unknown startup error';
  }

  if (error.message) {
    return error.message;
  }

  if (Array.isArray(error.errors) && error.errors.length > 0) {
    return error.errors.map((nestedError) => nestedError.message || nestedError.code || String(nestedError)).join('; ');
  }

  return String(error);
};

app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

// Middleware
app.set('trust proxy', 1);
app.use(cors({
  origin: (origin, callback) => {
    const normalizedOrigin = normalizeOrigin(origin);
    const wildcardAllowed = allowedOrigins.includes('*')
      && ['development', 'test'].includes(NODE_ENV);
    if (!normalizedOrigin || wildcardAllowed || allowedOrigins.includes(normalizedOrigin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Add security headers for OAuth popups
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
  next();
});

// Apply rate limiting to all API routes
app.use('/api', apiLimiter);


// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check route
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// API routes with /api prefix
app.use('/api/auth/google', googleAuthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/publications', publicationsRoutes);
app.use('/api/patents', patentsRoutes);
app.use('/api/ip-assets', ipAssetsRoutes);
app.use('/api/ipr', ipAssetsRoutes); // IPR alias for ip-assets
app.use('/api/projects', projectsRoutes);
app.use('/api/labs', labsRoutes);
app.use('/api/research-centers', labsRoutes); // Research centers alias for labs
app.use('/api/consultancy', consultancyRoutes);
app.use('/api/materials', materialsRoutes);
app.use('/api/awards', awardsRoutes);
app.use('/api/student-projects', studentProjectsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/dashboard', dashboardRoutes);

// NEW: /api/v1 routes (Prisma-based)
const v1Routes = require('./src/routes/index');
app.use('/api/v1', v1Routes);

// Reminder job (review notifications)
const { startReminderJob, stopReminderJob } = require('./src/services/reminderJob');


// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Global error handler
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    // Validate both database clients used by the API before accepting traffic.
    await Promise.all([
      prisma.$queryRaw`SELECT NOW()`,
      pool.query('SELECT NOW()'),
    ]);
    console.log('✓ Database connections established');

    app.listen(PORT, () => {
      console.log(`✓ Server is running on port ${PORT}`);
      console.log(`✓ Environment: ${NODE_ENV}`);
      console.log(`✓ Health check: http://localhost:${PORT}/health`);
      console.log(`✓ API base URL: http://localhost:${PORT}/api`);
      console.log(`✓ Trust proxy: ${String(app.get('trust proxy'))}`);
      startReminderJob();
    });
  } catch (error) {
    console.error('✗ Failed to start server:', getStartupErrorMessage(error));
    if (Array.isArray(error.errors) && error.errors.length > 0) {
      console.error('Startup error details:', error.errors);
    } else {
      console.error(error);
    }
    process.exit(1);
  }
};

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (error) => {
  console.error('Unhandled Rejection:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  stopReminderJob();
  await pool.end();
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down gracefully...');
  stopReminderJob();
  await pool.end();
  await prisma.$disconnect();
  process.exit(0);
});

startServer();
