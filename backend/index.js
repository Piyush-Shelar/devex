/**
 * DevEx Hub – Express API Server
 * ================================
 * Database  : MongoDB Atlas via native MongoClient (no Mongoose)
 * Auth      : JWT (jsonwebtoken) + bcryptjs password hashing
 * File store: base64 encoded inside MongoDB `files` collection
 *
 * MongoDB Atlas Connection URL:
 *   Leave MONGO_URI empty below. Add your Atlas connection string before running.
 *
 * DNS Note:
 *   Google Public DNS (8.8.8.8 / 8.8.4.4) is set as the resolver so that
 *   mongodb+srv:// SRV records are resolved reliably regardless of local
 *   ISP DNS quality. This must be called before any network I/O.
 *
 * Collections inside database `devex_hub`:
 *   users       – registered users  { username, passwordHash, name, role }
 *   nodes       – blueprint canvas nodes
 *   connections – canvas edges
 *   tasks       – task matrix items
 *   messages    – chat messages
 *   files       – uploaded file metadata + base64 data
 *   activities  – workspace event log
 *   deadlines   – single document { "phase-1", "phase-2", "phase-3", "phase-4" }
 */

'use strict';
require('dotenv').config(); // loads backend/.env → GEMINI_API_KEY, etc.

// =============================================================================
// GOOGLE DNS OVERRIDE
// Must be the very first thing that runs – before any require() that touches
// the network (mongodb driver, http, etc.).
// MongoDB Atlas SRV records (_mongodb._tcp.<host>) require a DNS server that
// correctly handles SRV queries. Many ISP/local resolvers fail on these.
// Google Public DNS (8.8.8.8 / 8.8.4.4) resolves them reliably.
// =============================================================================
const dns = require('dns');
dns.setServers([
  '8.8.8.8',       // Google Public DNS – primary
  '8.8.4.4',       // Google Public DNS – secondary
  '[2001:4860:4860::8888]', // Google IPv6 DNS – primary   (fallback)
  '[2001:4860:4860::8844]', // Google IPv6 DNS – secondary (fallback)
]);
// Prefer IPv4 addresses when both A and AAAA records exist.
// Avoids connectivity issues on networks where IPv6 routing to Atlas is broken.
dns.setDefaultResultOrder('ipv4first');
console.log('🌐  DNS resolver set to Google Public DNS (8.8.8.8 / 8.8.4.4)');

const express    = require('express');
const cors       = require('cors');
const jwt        = require('jsonwebtoken');
const bcrypt     = require('bcryptjs');
const multer     = require('multer');
const { MongoClient, ObjectId } = require('mongodb');
const mongoose      = require('mongoose');
const docSyncRouter = require('./routes/docSync');
const graphRouter   = require('./routes/graph');

// =============================================================================
// CONFIGURATION  – fill MONGO_URI with your Atlas connection string
// =============================================================================
const MONGO_URI=process.env.MONGO_URI;           // <-- paste your MongoDB Atlas URI here
const DB_NAME     = 'devex_hub';
const JWT_SECRET  = process.env.JWT_SECRET;
const PORT        = process.env.PORT || 5000;

// =============================================================================
// EXPRESS + MULTER SETUP
// =============================================================================
const app    = express();
const upload = multer({ storage: multer.memoryStorage() }); // files stored in memory then base64'd

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20mb' }));

// ── Doc Sync AI routes (no auth required for hook payloads) ──────────────────
app.use('/api/docs', docSyncRouter);

// ── Dependency Graph & Impact Analyzer routes ─────────────────────────────────
app.use('/api/graph', graphRouter);

// =============================================================================
// MONGODB CLIENT – single shared client instance
// =============================================================================
let db; // will hold the MongoClient database reference after connect()

// MongoClient options tuned for Atlas SRV connectivity
const MONGO_OPTIONS = {
  // Force IPv4 so the driver never tries an IPv6 path that may not route to Atlas
  family: 4,
  // How long (ms) the driver waits for a server to be found in the topology
  serverSelectionTimeoutMS: 10000,
  // How long (ms) to wait for a TCP socket connection
  connectTimeoutMS: 10000,
  // Keep idle connections alive so Atlas doesn't drop them
  socketTimeoutMS: 45000,
  // Stable API version – prevents breaking changes from Atlas upgrades
  serverApi: { version: '1', strict: false, deprecationErrors: false },
};

async function connectDB() {
  if (!MONGO_URI) {
    console.warn('\n⚠️  MONGO_URI is empty. Please add your MongoDB Atlas connection string in backend/index.js\n');
    return;
  }
  const client = new MongoClient(MONGO_URI, MONGO_OPTIONS);
  await client.connect();
  db = client.db(DB_NAME);

  // Ping the deployment to confirm the connection is live
  await db.command({ ping: 1 });
  console.log(`✅  Connected to MongoDB Atlas — database: ${DB_NAME}`);

  // Connect Mongoose (same Atlas URI) for DocDriftLog, GraphTopology, CommitImpact schemas
  await mongoose.connect(MONGO_URI, { dbName: DB_NAME, family: 4 });
  // Ensure models are registered (importing them registers the schema)
  require('./models/DocDriftLog');
  require('./models/GraphTopology');
  require('./models/CommitImpact');
  console.log('✅  Mongoose connected — DocDriftLog, GraphTopology, CommitImpact schemas ready');

  // Ensure unique index on username
  await db.collection('users').createIndex({ username: 1 }, { unique: true });

  // Seed default admin + employee if users collection is empty
  const count = await db.collection('users').countDocuments();
  if (count === 0) {
    const adminHash    = await bcrypt.hash('admin123', 10);
    const employeeHash = await bcrypt.hash('engineer123', 10);
    await db.collection('users').insertMany([
      { username: 'admin',    passwordHash: adminHash,    name: 'Dev Lead Admin',  role: 'admin'    },
      { username: 'engineer', passwordHash: employeeHash, name: 'Staff Engineer',  role: 'employee' },
    ]);
    console.log('🌱  Seeded default users:');
    console.log('     admin     / admin123    (Tech Lead)');
    console.log('     engineer  / engineer123 (Staff Engineer)');
  }

  // Seed default phase deadlines doc if missing
  const dlCount = await db.collection('deadlines').countDocuments();
  if (dlCount === 0) {
    await db.collection('deadlines').insertOne({
      'phase-1': '2026-07-15',
      'phase-2': '2026-07-30',
      'phase-3': '2026-08-25',
      'phase-4': '2026-09-10',
    });
    console.log('🌱  Seeded default phase deadlines');
  }
}

// =============================================================================
// MIDDLEWARE – DB check + JWT authentication
// =============================================================================

// Guard: returns 503 if MongoDB is not connected yet
function requireDB(req, res, next) {
  if (!db) {
    return res.status(503).json({ error: 'Database not connected. Please set MONGO_URI in backend/index.js.' });
  }
  next();
}

// JWT auth middleware – attaches decoded user to req.user
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, username, name, role }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired JWT token.' });
  }
}

// Role guard – only admins may proceed
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required for this action.' });
  }
  next();
}

// =============================================================================
// ROUTE: HEALTH CHECK
// =============================================================================
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', dbConnected: !!db, timestamp: new Date().toISOString() });
});

// =============================================================================
// ROUTE: AUTH  –  POST /api/auth/login
// =============================================================================
app.post('/api/auth/login', requireDB, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'username and password are required.' });
    }

    const user = await db.collection('users').findOne({ username: username.trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = jwt.sign(
      { id: user._id.toString(), username: user.username, name: user.name, role: user.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.json({
      token,
      user: { id: user._id.toString(), name: user.name, role: user.role, username: user.username }
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/auth/me  – verify token and return user info (used on app boot)
app.get('/api/auth/me', requireDB, authenticate, async (req, res) => {
  try {
    const user = await db.collection('users').findOne({ _id: new ObjectId(req.user.id) });
    if (!user) return res.status(404).json({ error: 'User not found.' });
    return res.json({ id: user._id.toString(), name: user.name, role: user.role, username: user.username });
  } catch (err) {
    console.error('Auth/me error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/auth/register  – create a new user account (admin or employee)
app.post('/api/auth/register', requireDB, async (req, res) => {
  try {
    const { username, password, confirmPassword, name, role } = req.body;

    // Validation
    if (!username || !password || !name || !role) {
      return res.status(400).json({ error: 'username, password, name and role are all required.' });
    }
    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    if (!['admin', 'employee'].includes(role)) {
      return res.status(400).json({ error: 'role must be either "admin" or "employee".' });
    }

    // Check username uniqueness
    const existing = await db.collection('users').findOne({ username: username.trim().toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'Username is already taken. Please choose another.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const doc = {
      username:     username.trim().toLowerCase(),
      passwordHash,
      name:         name.trim(),
      role,
      createdAt:    new Date(),
    };

    const result = await db.collection('users').insertOne(doc);

    // Auto-issue a JWT so the user is logged in immediately after signup
    const token = jwt.sign(
      { id: result.insertedId.toString(), username: doc.username, name: doc.name, role: doc.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.status(201).json({
      token,
      user: { id: result.insertedId.toString(), name: doc.name, role: doc.role, username: doc.username },
    });
  } catch (err) {
    // Duplicate key (race condition safety net)
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Username is already taken. Please choose another.' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// =============================================================================
// ROUTE: NODES  –  Blueprint canvas nodes
// =============================================================================

// GET /api/nodes
app.get('/api/nodes', requireDB, authenticate, async (req, res) => {
  try {
    const nodes = await db.collection('nodes').find({}).toArray();
    const mapped = nodes.map(n => ({ ...n, id: n._id.toString(), _id: undefined }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET nodes error:', err);
    return res.status(500).json({ error: 'Failed to fetch nodes.' });
  }
});

// POST /api/nodes  (admin only)
app.post('/api/nodes', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const { type, name, x, y } = req.body;
    if (!type || !name) return res.status(400).json({ error: 'type and name are required.' });

    const doc = { type, name, x: x || 100, y: y || 100, createdBy: req.user.name, createdAt: new Date() };
    const result = await db.collection('nodes').insertOne(doc);
    return res.status(201).json({ ...doc, id: result.insertedId.toString(), _id: undefined });
  } catch (err) {
    console.error('POST nodes error:', err);
    return res.status(500).json({ error: 'Failed to create node.' });
  }
});

// PUT /api/nodes/:id  (admin only) – rename or reposition
app.put('/api/nodes/:id', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, x, y } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (x    !== undefined) update.x    = x;
    if (y    !== undefined) update.y    = y;

    await db.collection('nodes').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: update }
    );
    return res.json({ success: true });
  } catch (err) {
    console.error('PUT nodes error:', err);
    return res.status(500).json({ error: 'Failed to update node.' });
  }
});

// DELETE /api/nodes/:id  (admin only) – also removes attached connections
app.delete('/api/nodes/:id', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    await db.collection('nodes').deleteOne({ _id: new ObjectId(id) });
    // Remove all connections that reference this node
    await db.collection('connections').deleteMany({ $or: [{ from: id }, { to: id }] });
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE nodes error:', err);
    return res.status(500).json({ error: 'Failed to delete node.' });
  }
});

// =============================================================================
// ROUTE: CONNECTIONS  –  Canvas edges
// =============================================================================

// GET /api/connections
app.get('/api/connections', requireDB, authenticate, async (req, res) => {
  try {
    const conns = await db.collection('connections').find({}).toArray();
    const mapped = conns.map(c => ({ from: c.from, to: c.to }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET connections error:', err);
    return res.status(500).json({ error: 'Failed to fetch connections.' });
  }
});

// POST /api/connections  (admin only)
app.post('/api/connections', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const { from, to } = req.body;
    if (!from || !to) return res.status(400).json({ error: 'from and to node IDs are required.' });

    // Prevent duplicate edges
    const exists = await db.collection('connections').findOne({
      $or: [{ from, to }, { from: to, to: from }]
    });
    if (exists) return res.status(409).json({ error: 'Connection already exists.' });

    await db.collection('connections').insertOne({ from, to, createdAt: new Date() });
    return res.status(201).json({ from, to });
  } catch (err) {
    console.error('POST connections error:', err);
    return res.status(500).json({ error: 'Failed to create connection.' });
  }
});

// DELETE /api/connections  (admin only) – body: { from, to }
app.delete('/api/connections', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const { from, to } = req.body;
    await db.collection('connections').deleteOne({ from, to });
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE connections error:', err);
    return res.status(500).json({ error: 'Failed to delete connection.' });
  }
});

// =============================================================================
// ROUTE: TASKS  –  Task matrix
// =============================================================================

// GET /api/tasks
app.get('/api/tasks', requireDB, authenticate, async (req, res) => {
  try {
    const tasks = await db.collection('tasks').find({}).sort({ createdAt: 1 }).toArray();
    const mapped = tasks.map(t => ({ ...t, id: t._id.toString(), _id: undefined }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET tasks error:', err);
    return res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

// POST /api/tasks  (admin only)
app.post('/api/tasks', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const { title, phase, deadline } = req.body;
    if (!title || !phase) return res.status(400).json({ error: 'title and phase are required.' });

    const doc = { title, phase, completed: false, completedOn: '', deadline: deadline || '', createdAt: new Date() };
    const result = await db.collection('tasks').insertOne(doc);
    return res.status(201).json({ ...doc, id: result.insertedId.toString(), _id: undefined });
  } catch (err) {
    console.error('POST tasks error:', err);
    return res.status(500).json({ error: 'Failed to create task.' });
  }
});

// PUT /api/tasks/:id  – toggle completion (both roles) or full update (admin)
app.put('/api/tasks/:id', requireDB, authenticate, async (req, res) => {
  try {
    const { completed, completedOn, title, phase, deadline } = req.body;
    const update = {};

    // Any role can toggle completion
    if (completed  !== undefined) update.completed  = completed;
    if (completedOn !== undefined) update.completedOn = completedOn;

    // Only admins can edit title/phase/deadline
    if (req.user.role === 'admin') {
      if (title    !== undefined) update.title    = title;
      if (phase    !== undefined) update.phase    = phase;
      if (deadline !== undefined) update.deadline = deadline;
    }

    await db.collection('tasks').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: update }
    );
    return res.json({ success: true });
  } catch (err) {
    console.error('PUT tasks error:', err);
    return res.status(500).json({ error: 'Failed to update task.' });
  }
});

// DELETE /api/tasks/:id  (admin only)
app.delete('/api/tasks/:id', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    await db.collection('tasks').deleteOne({ _id: new ObjectId(req.params.id) });
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE tasks error:', err);
    return res.status(500).json({ error: 'Failed to delete task.' });
  }
});

// =============================================================================
// ROUTE: MESSAGES  –  Team chat
// =============================================================================

// GET /api/messages
app.get('/api/messages', requireDB, authenticate, async (req, res) => {
  try {
    const msgs = await db.collection('messages').find({}).sort({ createdAt: 1 }).toArray();
    const mapped = msgs.map(m => ({ ...m, id: m._id.toString(), _id: undefined }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET messages error:', err);
    return res.status(500).json({ error: 'Failed to fetch messages.' });
  }
});

// POST /api/messages  (both roles)
app.post('/api/messages', requireDB, authenticate, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) return res.status(400).json({ error: 'Message content is required.' });

    const now     = new Date();
    const hours   = now.getHours();
    const mins    = String(now.getMinutes()).padStart(2, '0');
    const ampm    = hours >= 12 ? 'PM' : 'AM';
    const hrDisp  = hours % 12 || 12;
    const timeStr = `${hrDisp}:${mins} ${ampm}`;
    const initials = req.user.name.split(' ').map(n => n[0]).join('').toUpperCase();
    const color    = req.user.role === 'admin' ? 'bg-blue-600' : 'bg-emerald-600';

    const doc = {
      user:      req.user.name,
      role:      req.user.role === 'admin' ? 'Tech Lead' : 'Engineer',
      avatar:    initials,
      color,
      content:   content.trim(),
      time:      timeStr,
      createdAt: now,
    };

    const result = await db.collection('messages').insertOne(doc);
    return res.status(201).json({ ...doc, id: result.insertedId.toString(), _id: undefined });
  } catch (err) {
    console.error('POST messages error:', err);
    return res.status(500).json({ error: 'Failed to send message.' });
  }
});

// =============================================================================
// ROUTE: FILES  –  Asset repository
// =============================================================================

// GET /api/files  – list metadata only (no base64 data in list response)
app.get('/api/files', requireDB, authenticate, async (req, res) => {
  try {
    const files = await db.collection('files')
      .find({}, { projection: { data: 0 } })
      .sort({ uploadedAt: -1 })
      .toArray();
    const mapped = files.map(f => ({ ...f, id: f._id.toString(), _id: undefined }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET files error:', err);
    return res.status(500).json({ error: 'Failed to fetch files.' });
  }
});

// POST /api/files  – upload file (both roles)
app.post('/api/files', requireDB, authenticate, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided.' });

    const f          = req.file;
    const extension  = f.originalname.split('.').pop().toLowerCase();
    const base64Data = f.buffer.toString('base64');

    let sizeStr;
    if (f.size > 1024 * 1024) {
      sizeStr = `${(f.size / (1024 * 1024)).toFixed(1)} MB`;
    } else {
      sizeStr = `${Math.round(f.size / 1024)} KB`;
    }

    const now     = new Date();
    const months  = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const timeStr = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

    const doc = {
      name:       f.originalname,
      size:       sizeStr,
      time:       timeStr,
      extension,
      mimeType:   f.mimetype,
      uploadedBy: req.user.name,
      data:       base64Data,
      uploadedAt: now,
    };

    const result = await db.collection('files').insertOne(doc);
    const { data: _omit, ...meta } = doc;
    return res.status(201).json({ ...meta, id: result.insertedId.toString(), _id: undefined });
  } catch (err) {
    console.error('POST files error:', err);
    return res.status(500).json({ error: 'Failed to upload file.' });
  }
});

// GET /api/files/:id/download  – stream file back as binary
app.get('/api/files/:id/download', requireDB, authenticate, async (req, res) => {
  try {
    const file = await db.collection('files').findOne({ _id: new ObjectId(req.params.id) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const buffer = Buffer.from(file.data, 'base64');
    res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    return res.send(buffer);
  } catch (err) {
    console.error('GET files/download error:', err);
    return res.status(500).json({ error: 'Failed to download file.' });
  }
});

// DELETE /api/files/:id  (admin only)
app.delete('/api/files/:id', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    await db.collection('files').deleteOne({ _id: new ObjectId(req.params.id) });
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE files error:', err);
    return res.status(500).json({ error: 'Failed to delete file.' });
  }
});

// =============================================================================
// ROUTE: ACTIVITIES  –  Workspace event log
// =============================================================================

// GET /api/activities
app.get('/api/activities', requireDB, authenticate, async (req, res) => {
  try {
    const acts = await db.collection('activities').find({}).sort({ createdAt: -1 }).limit(50).toArray();
    const mapped = acts.map(a => ({ ...a, id: a._id.toString(), _id: undefined }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET activities error:', err);
    return res.status(500).json({ error: 'Failed to fetch activities.' });
  }
});

// POST /api/activities  – log a new event (both roles)
app.post('/api/activities', requireDB, authenticate, async (req, res) => {
  try {
    const { user, action, tag } = req.body;
    if (!action || !tag) return res.status(400).json({ error: 'action and tag are required.' });

    const doc = {
      user:      user || req.user.name,
      action,
      tag,
      time:      'Just now',
      createdAt: new Date(),
    };

    const result = await db.collection('activities').insertOne(doc);
    return res.status(201).json({ ...doc, id: result.insertedId.toString(), _id: undefined });
  } catch (err) {
    console.error('POST activities error:', err);
    return res.status(500).json({ error: 'Failed to log activity.' });
  }
});

// DELETE /api/activities  – clear all log entries (admin only)
app.delete('/api/activities', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    await db.collection('activities').deleteMany({});
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE activities error:', err);
    return res.status(500).json({ error: 'Failed to clear activities.' });
  }
});

// =============================================================================
// ROUTE: DEADLINES  –  Phase deadline settings
// =============================================================================

// GET /api/deadlines
app.get('/api/deadlines', requireDB, authenticate, async (req, res) => {
  try {
    const doc = await db.collection('deadlines').findOne({});
    if (!doc) return res.json({});
    const { _id, ...deadlines } = doc;
    return res.json(deadlines);
  } catch (err) {
    console.error('GET deadlines error:', err);
    return res.status(500).json({ error: 'Failed to fetch deadlines.' });
  }
});

// PUT /api/deadlines  (admin only) – patch one or more phase values
app.put('/api/deadlines', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const updates = req.body; // e.g. { "phase-1": "2026-08-01" }
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: 'Request body must be a JSON object of phase -> date pairs.' });
    }
    await db.collection('deadlines').updateOne({}, { $set: updates }, { upsert: true });
    return res.json({ success: true });
  } catch (err) {
    console.error('PUT deadlines error:', err);
    return res.status(500).json({ error: 'Failed to update deadlines.' });
  }
});

// =============================================================================
// ROUTE: ENV DRIFT – System Outline Config + Developer Pre-flight Checks
// =============================================================================

const DEFAULT_ENV_CONFIG = `# DevEx Hub - System Environment Configuration
# Managed by: Tech Lead Admin
# Version: 1.0.0

project: "DevEx Hub Platform"
version: "1.0.0"

runtime:
  node:
    required: ">=18.0.0 <21.0.0"
    recommended: "20.x LTS"
    lts: true
  java:
    required: ">=17.0.0"
    recommended: "21 LTS"
    lts: true
  python:
    required: ">=3.10.0"
    recommended: "3.12.x"
    lts: false

package_managers:
  npm:
    required: ">=9.0.0"
  maven:
    required: ">=3.9.0"
  pip:
    required: ">=23.0"

environment_variables:
  required:
    - NODE_ENV
    - DATABASE_URL
    - JWT_SECRET
  optional:
    - LOG_LEVEL
    - PORT
    - DEBUG

os_compatibility:
  - linux
  - darwin
  - windows`;

// ── Semver helpers ────────────────────────────────────────────────────────────
function cmpSemver(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const av = a[i] || 0, bv = b[i] || 0;
    if (av < bv) return -1;
    if (av > bv) return  1;
  }
  return 0;
}

// Checks if `version` (e.g. "v21.2.0") satisfies `requirement` (e.g. ">=18.0.0 <21.0.0")
function checkVersionReq(version, requirement) {
  if (!version || !requirement) return { ok: true, detail: '' };
  const cleanVer  = version.replace(/^v/, '');
  const verParts  = cleanVer.split('.').map(Number);
  const constraints = requirement.trim().split(/\s+/);

  for (const constraint of constraints) {
    const m = constraint.match(/^(>=|<=|>|<|!=|=?)(.+)$/);
    if (!m) continue;
    const [, op, ver] = m;
    const reqParts = ver.split('.').map(Number);
    const cmp = cmpSemver(verParts, reqParts);

    if (op === '>='  && cmp <  0) return { ok: false, detail: `${version} does not satisfy ${constraint}` };
    if (op === '<='  && cmp >  0) return { ok: false, detail: `${version} does not satisfy ${constraint}` };
    if (op === '>'   && cmp <= 0) return { ok: false, detail: `${version} does not satisfy ${constraint}` };
    if (op === '<'   && cmp >= 0) return { ok: false, detail: `${version} does not satisfy ${constraint}` };
    if (op === '!='  && cmp === 0)return { ok: false, detail: `${version} does not satisfy ${constraint}` };
  }
  return { ok: true, detail: '' };
}

// Parse "required" value for a given runtime key from raw YAML/text content
function parseRequirement(content, runtimeKey) {
  // Matches blocks like:  node:\n    required: ">=18.0.0 <21.0.0"
  const re = new RegExp(`${runtimeKey}:[\\s\\S]*?required:\\s*["']?([^"'\\n]+)["']?`, 'm');
  const m   = content.match(re);
  return m ? m[1].trim() : null;
}

// GET /api/env/config
app.get('/api/env/config', requireDB, authenticate, async (req, res) => {
  try {
    const doc = await db.collection('env_configs').findOne({}, { sort: { publishedAt: -1 } });
    if (!doc) return res.json({ content: DEFAULT_ENV_CONFIG, publishedBy: 'System Default', publishedAt: null });
    const { _id, ...rest } = doc;
    return res.json(rest);
  } catch (err) {
    console.error('GET env/config error:', err);
    return res.status(500).json({ error: 'Failed to fetch env config.' });
  }
});

// PUT /api/env/config  (admin only)
app.put('/api/env/config', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) return res.status(400).json({ error: 'Config content is required.' });

    const doc = {
      content:     content.trim(),
      publishedBy: req.user.name,
      publishedAt: new Date(),
    };
    // Keep only one authoritative config doc
    await db.collection('env_configs').deleteMany({});
    await db.collection('env_configs').insertOne(doc);
    return res.json({ success: true, ...doc });
  } catch (err) {
    console.error('PUT env/config error:', err);
    return res.status(500).json({ error: 'Failed to publish env config.' });
  }
});

// GET /api/env/checks
app.get('/api/env/checks', requireDB, authenticate, async (req, res) => {
  try {
    const checks = await db.collection('env_checks')
      .find({}).sort({ timestamp: -1 }).limit(200).toArray();
    const mapped = checks.map(c => ({ ...c, id: c._id.toString(), _id: undefined }));
    return res.json(mapped);
  } catch (err) {
    console.error('GET env/checks error:', err);
    return res.status(500).json({ error: 'Failed to fetch env checks.' });
  }
});

// POST /api/env/checks – submit a developer pre-flight check
app.post('/api/env/checks', requireDB, authenticate, async (req, res) => {
  try {
    const { targetProject, localEnv } = req.body;
    if (!targetProject || !localEnv)
      return res.status(400).json({ error: 'targetProject and localEnv are required.' });

    // Load the current published config (fall back to default if none)
    const cfgDoc  = await db.collection('env_configs').findOne({}, { sort: { publishedAt: -1 } });
    const content = cfgDoc ? cfgDoc.content : DEFAULT_ENV_CONFIG;

    const driftDetails = [];

    for (const [key, localVer] of Object.entries(localEnv)) {
      if (!localVer) continue;
      const req_ = parseRequirement(content, key);
      if (!req_) continue;
      const result = checkVersionReq(localVer, req_);
      if (!result.ok) {
        driftDetails.push({ runtime: key, local: localVer, required: req_, detail: result.detail });
      }
    }

    const status = driftDetails.length > 0 ? 'drift' : 'pass';
    const doc = {
      developerName:     req.user.name,
      developerUsername: req.user.username,
      deviceName:        req.body.deviceName || `${req.user.username}-machine`,
      targetProject,
      localEnv,
      status,
      driftDetails,
      timestamp: new Date(),
    };

    const result = await db.collection('env_checks').insertOne(doc);
    return res.status(201).json({ ...doc, id: result.insertedId.toString(), _id: undefined });
  } catch (err) {
    console.error('POST env/checks error:', err);
    return res.status(500).json({ error: 'Failed to submit env check.' });
  }
});

// DELETE /api/env/checks/:id  (admin only)
app.delete('/api/env/checks/:id', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    await db.collection('env_checks').deleteOne({ _id: new ObjectId(req.params.id) });
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE env/check error:', err);
    return res.status(500).json({ error: 'Failed to delete check.' });
  }
});

// DELETE /api/env/checks  (admin only) – clear entire log
app.delete('/api/env/checks', requireDB, authenticate, requireAdmin, async (req, res) => {
  try {
    await db.collection('env_checks').deleteMany({});
    return res.json({ success: true });
  } catch (err) {
    console.error('DELETE env/checks clear error:', err);
    return res.status(500).json({ error: 'Failed to clear checks.' });
  }
});

// =============================================================================
// START SERVER
// =============================================================================
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`\n🚀  DevEx Hub API running on http://localhost:${PORT}`);
      console.log(`    Health check: http://localhost:${PORT}/api/health\n`);
    });
  })
  .catch((err) => {
    console.error('❌  Failed to connect to MongoDB:', err.message);
    // Start server anyway so health endpoint can respond with DB status
    app.listen(PORT, () => {
      console.log(`⚠️   Server started WITHOUT database on http://localhost:${PORT}`);
    });
  });
