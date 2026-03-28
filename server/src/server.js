require('dotenv').config();
const express      = require('express');
const helmet       = require('helmet');
const cors         = require('cors');
const compression  = require('compression');
const cookieParser = require('cookie-parser');
const morgan       = require('morgan');
const rateLimit    = require('express-rate-limit');
const path         = require('path');
const logger       = require('./config/logger');
const { errorHandler } = require('./middleware/errorHandler');

const app    = express();
const PORT   = process.env.PORT || 4000;
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: isProd, crossOriginEmbedderPolicy: isProd }));

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4000').split(',');
app.use(cors({
  origin: (origin, cb) => (!origin || allowedOrigins.includes(origin) ? cb(null, true) : cb(new Error('CORS policy violation'))),
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE'],
  allowedHeaders: ['Content-Type','Authorization'],
}));

app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(morgan('combined', { stream: { write: (m) => logger.http(m.trim()) } }));

const apiLimit = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests' },
});
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  message: { error: 'Too many login attempts' },
  skipSuccessfulRequests: true,
});

app.use('/api', apiLimit);
app.use('/api/auth/login', loginLimit);

app.use('/api/auth',        require('./routes/auth'));
app.use('/api/stations',    require('./routes/stations'));
app.use('/api/sessions',    require('./routes/sessions'));
app.use('/api/rates',       require('./routes/rates'));
app.use('/api/tournaments', require('./routes/tournaments'));
app.use('/api',             require('./routes/api'));

if (isProd) {
  const clientDist = path.join(__dirname, '../../client/dist');
  app.use(express.static(clientDist, { index: false }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

app.listen(PORT, () => {
  logger.info('Server started', { port: PORT, env: process.env.NODE_ENV || 'development' });
  console.log(`\n⚡  Game Solutions API | http://localhost:${PORT}/api\n`);
});

process.on('unhandledRejection', (r) => logger.error('Unhandled rejection', { reason: r }));
process.on('uncaughtException', (e) => { logger.error('Uncaught exception', { error: e.message }); process.exit(1); });

module.exports = app;
