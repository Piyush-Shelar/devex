'use strict';
/**
 * graph.js — Express router for the real Dependency Graph & Impact Analyzer.
 *
 * Routes:
 *   GET  /api/graph/topology        → return (or auto-build) scanned node/edge graph
 *   POST /api/graph/build           → force rescan project files → rebuild topology
 *   GET  /api/graph/commits         → return last 20 CommitImpact records (UI shape)
 *   GET  /api/graph/diff/:hash      → return real git diff for AST diff panel
 *   POST /api/graph/trigger-scan    → git log → find new commits → Groq analysis → save
 */
const express          = require('express');
const router           = express.Router();
const { execSync }     = require('child_process');
const fs               = require('fs');
const path             = require('path');
const Groq             = require('groq-sdk');
const GraphTopology    = require('../models/GraphTopology');
const CommitImpact     = require('../models/CommitImpact');

// Project root is two directories above backend/routes/
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

// ── Groq client ───────────────────────────────────────────────────────────────
function getGroqClient() {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY is not set in backend/.env');
  return new Groq({ apiKey: key });
}

// ── Canvas layout constants ───────────────────────────────────────────────────
const COL   = { schema: 40, route: 400, gateway: 760, client: 1100 };
const ROW_H = 180;   // vertical spacing between nodes in same column

// ── Colour palette per kind ───────────────────────────────────────────────────
const KIND_COLOUR = {
  schema:  '#10b981',  // emerald
  service: '#3b82f6',  // blue
  inline:  '#6366f1',  // indigo
  gateway: '#8b5cf6',  // violet
  client:  '#06b6d4',  // cyan
};

// ─────────────────────────────────────────────────────────────────────────────
// PROJECT SCANNER
// Reads the real filesystem and builds a node/edge graph of the MERN project.
// ─────────────────────────────────────────────────────────────────────────────
function scanProjectNodes() {
  const nodes = [];
  const edges = [];
  const schemaNodes  = [];
  const routeNodes   = [];

  // ── 1. backend/models/*.js → Schema nodes ────────────────────────────────
  const modelsDir = path.join(PROJECT_ROOT, 'backend', 'models');
  if (fs.existsSync(modelsDir)) {
    fs.readdirSync(modelsDir)
      .filter(f => f.endsWith('.js'))
      .forEach(file => {
        const content = fs.readFileSync(path.join(modelsDir, file), 'utf8');
        const name    = file.replace('.js', '');
        const id      = `model-${name.toLowerCase()}`;
        const fields  = extractMongooseFields(content);
        const node    = {
          id, label: `${name} Schema`, techBadge: 'MongoDB Schema',
          typeClr: KIND_COLOUR.schema, kind: 'schema',
          file: `backend/models/${file}`, owner: 'Team',
          items: fields.length ? fields.slice(0, 8) : ['(no fields detected)'],
          x: COL.schema, y: schemaNodes.length * ROW_H + 60,
        };
        nodes.push(node);
        schemaNodes.push(node);
      });
  }

  // ── 2. backend/routes/*.js → Service nodes ────────────────────────────────
  const routesDir = path.join(PROJECT_ROOT, 'backend', 'routes');
  if (fs.existsSync(routesDir)) {
    fs.readdirSync(routesDir)
      .filter(f => f.endsWith('.js'))
      .forEach(file => {
        const content = fs.readFileSync(path.join(routesDir, file), 'utf8');
        const name    = file.replace('.js', '');
        const id      = `route-${name.toLowerCase()}`;
        const routes  = extractRoutes(content, 'router');
        const node    = {
          id,
          label: `${capitalise(name)} Service`,
          techBadge: 'Express Router',
          typeClr: KIND_COLOUR.service,
          kind: 'service',
          file: `backend/routes/${file}`,
          owner: 'Team',
          items: routes.length ? routes.slice(0, 6) : [`/${name} endpoints`],
          x: COL.route, y: routeNodes.length * ROW_H + 60,
        };
        nodes.push(node);
        routeNodes.push(node);

        // Edge: any model this route requires → route
        const modelDepRe = /require\(['"`]\.\.\/models\/(\w+)['"`]\)/g;
        let m;
        while ((m = modelDepRe.exec(content)) !== null) {
          const modelId = `model-${m[1].toLowerCase()}`;
          if (nodes.find(n => n.id === modelId)) {
            edges.push({
              id: `e-${modelId}-${id}`,
              from: modelId, to: id,
              label: `Used by ${capitalise(name)}`,
              binding: 'db-rw',
            });
          }
        }
      });
  }

  // ── 3. Inline route groups extracted from backend/index.js ───────────────
  const indexPath = path.join(PROJECT_ROOT, 'backend', 'index.js');
  if (fs.existsSync(indexPath)) {
    const content = fs.readFileSync(indexPath, 'utf8');
    const groups  = {};
    const re      = /app\.(get|post|put|delete|patch)\s*\(\s*['"`](\/api\/([^/'"` ]+)[^'"` ]*)['"`]/g;
    let m;
    while ((m = re.exec(content)) !== null) {
      const prefix = m[3];
      if (!prefix) continue;
      if (!groups[prefix]) groups[prefix] = [];
      groups[prefix].push(`${m[1].toUpperCase().padEnd(6)} ${m[2]}`);
    }
    Object.entries(groups).forEach(([prefix, routes]) => {
      const id = `inline-${prefix}`;
      if (nodes.find(n => n.id === id)) return;
      const node = {
        id, label: `${capitalise(prefix)} API`,
        techBadge: 'Express Inline', typeClr: KIND_COLOUR.inline, kind: 'service',
        file: `backend/index.js (/${prefix})`, owner: 'Team',
        items: routes.slice(0, 5),
        x: COL.route, y: routeNodes.length * ROW_H + 60,
      };
      nodes.push(node);
      routeNodes.push(node);
    });
  }

  // ── 4. Express Gateway node ────────────────────────────────────────────────
  const gatewayY = Math.max(200, Math.round((routeNodes.length - 1) * ROW_H / 2));
  const gatewayNode = {
    id: 'express-backend', label: 'Express API Server',
    techBadge: 'Node.js + Express', typeClr: KIND_COLOUR.gateway, kind: 'gateway',
    file: 'backend/index.js', owner: 'Team',
    items: ['JWT Middleware', 'CORS Handler', 'MongoDB Client', 'Route Registry', 'Error Handler'],
    x: COL.gateway, y: gatewayY,
  };
  nodes.push(gatewayNode);

  // ── 5. React Frontend node ─────────────────────────────────────────────────
  const frontendNode = {
    id: 'frontend-app', label: 'React Frontend',
    techBadge: 'React + Vite', typeClr: KIND_COLOUR.client, kind: 'client',
    file: 'src/App.jsx', owner: 'Team',
    items: ['Dashboard', 'Impact Analyzer', 'Doc Sync Sentinel', 'Team Chat', 'Task Matrix'],
    x: COL.client, y: gatewayY,
  };
  nodes.push(frontendNode);

  // ── 6. Edges: route nodes → gateway, gateway → frontend ───────────────────
  routeNodes.forEach(n => {
    edges.push({
      id: `e-${n.id}-gateway`,
      from: n.id, to: 'express-backend',
      label: 'Registered route', binding: 'http',
    });
  });
  edges.push({
    id: 'e-gateway-frontend',
    from: 'express-backend', to: 'frontend-app',
    label: 'REST API', binding: 'http',
  });

  return { nodes, edges };
}

// ── Extract Mongoose schema field names ───────────────────────────────────────
function extractMongooseFields(content) {
  const fields = new Set();
  // e.g.  fieldName: { type: String, ... }
  const re1 = /^\s{2,}(\w+)\s*:\s*\{[^}]*type\s*:/gm;
  // e.g.  fieldName: String
  const re2 = /^\s{2,}(\w+)\s*:\s*(?:String|Number|Boolean|Date|\[)/gm;
  const skip = new Set(['type','required','default','enum','index','unique','ref','select']);
  let m;
  while ((m = re1.exec(content)) !== null) if (!skip.has(m[1])) fields.add(`${m[1]}: Field`);
  while ((m = re2.exec(content)) !== null) if (!skip.has(m[1]) && !fields.has(`${m[1]}: Field`)) fields.add(`${m[1]}: Field`);
  return [...fields];
}

// ── Extract route method+path strings ────────────────────────────────────────
function extractRoutes(content, varName) {
  const re = new RegExp(`${varName}\\.(get|post|put|delete|patch)\\s*\\(\\s*['"\`]([^'"\` ]+)['"\`]`, 'g');
  const routes = [];
  let m;
  while ((m = re.exec(content)) !== null) {
    routes.push(`${m[1].toUpperCase().padEnd(6)} ${m[2]}`);
  }
  return routes;
}

// ── BFS downstream impact (returns arrays, not Sets) ─────────────────────────
function bfsImpact(targetId, edges) {
  const affectedNodes = new Set();
  const affectedEdges = new Set();
  const queue   = [targetId];
  const visited = new Set([targetId]);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const e of edges) {
      if (e.from === cur) {
        affectedEdges.add(e.id);
        if (!visited.has(e.to)) {
          visited.add(e.to);
          affectedNodes.add(e.to);
          queue.push(e.to);
        }
      }
    }
  }
  return { affectedNodes: [...affectedNodes], affectedEdges: [...affectedEdges] };
}

// ── Capitalise first letter ───────────────────────────────────────────────────
function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ── Map CommitImpact DB doc → UI shape expected by DependencyGraphView ────────
function toUICommit(c) {
  const initials = (c.author || 'UN')
    .split(' ').map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
  const hasImpact = c.status === 'breaking' || c.status === 'warning';
  return {
    id:       c._id.toString(),
    hash:     '#' + c.shortHash,
    author:   c.author,
    avatar:   initials,
    time:     c.time,
    message:  c.message,
    files:    c.files,
    status:   c.status,
    severity: c.severity,
    alert: hasImpact ? {
      file:            c.files[0] || 'unknown',
      changeType:      c.changeType,
      field:           '',
      description:     c.description,
      targetNodeId:    c.targetNodeId,
      affectedNodeIds: c.affectedNodeIds,
      affectedEdgeIds: c.affectedEdgeIds,
      atRiskCount:     c.atRiskCount,
    } : null,
  };
}

// ── Groq: analyze commit diff for service impact ──────────────────────────────
async function analyzeWithGroq(diff, changedFiles, nodes) {
  const groq = getGroqClient();
  const nodeList = nodes
    .filter(n => n.kind !== 'client')
    .map(n => `  id="${n.id}" | label="${n.label}" | file="${n.file}" | kind="${n.kind}"`)
    .join('\n');

  const systemPrompt = `You are an automated code impact analyzer for a MERN stack project. 
Return ONLY a valid JSON object — no markdown, no explanation outside the JSON.`;

  const userPrompt = `
Project services:
${nodeList}

Changed files:
${changedFiles.map(f => `  - ${f}`).join('\n') || '  (unknown)'}

Git diff (first 8000 chars):
${diff.slice(0, 8000)}

Analyze and return:
{
  "targetNodeId": "the id of the node whose file was DIRECTLY changed (match by file path, or 'express-backend' if unsure)",
  "affectedNodeIds": ["ids of services that CONSUME or DEPEND ON the changed code — empty array if none"],
  "isBreaking": false,
  "severity": "CRITICAL" or "HIGH" or "MEDIUM" or "LOW" or "NONE",
  "changeType": "REMOVED_FIELD" | "ADDED_ROUTE" | "MODIFIED_SCHEMA" | "API_CHANGED" | "DELETED_EXPORT" | "REFACTOR" | "BUG_FIX" | "FEATURE_ADD" | "DEPENDENCY_UPDATE" | "CONFIG_CHANGE",
  "description": "2-3 sentences explaining what changed and why it matters for downstream services"
}

Rules:
- isBreaking = true ONLY if: a field/method was deleted, a route signature changed incompatibly, or an exported name was removed
- affectedNodeIds must only include nodes whose files actually import or call the changed code
- severity NONE = cosmetic / comment only changes`;

  const completion = await groq.chat.completions.create({
    model:           'openai/gpt-oss-20b',
    response_format: { type: 'json_object' },
    temperature:     0.1,
    max_tokens:      512,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';
  return JSON.parse(raw);
}

// =============================================================================
// ROUTES
// =============================================================================

// ── GET /api/graph/topology ───────────────────────────────────────────────────
router.get('/topology', async (req, res) => {
  const projectId = req.query.projectId || 'devex-hub';
  try {
    let topo = await GraphTopology.findOne({ projectId }).sort({ builtAt: -1 });
    if (!topo) {
      // Auto-build on first call
      const { nodes, edges } = scanProjectNodes();
      topo = await GraphTopology.create({ projectId, nodes, edges });
    }
    return res.json({ nodes: topo.nodes, edges: topo.edges, builtAt: topo.builtAt });
  } catch (err) {
    console.error('topology error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/graph/build ─────────────────────────────────────────────────────
router.post('/build', async (req, res) => {
  const { projectId = 'devex-hub' } = req.body;
  try {
    const { nodes, edges } = scanProjectNodes();
    await GraphTopology.deleteMany({ projectId });
    const topo = await GraphTopology.create({ projectId, nodes, edges });
    return res.json({
      nodes:   topo.nodes,
      edges:   topo.edges,
      builtAt: topo.builtAt,
      message: `Scanned ${nodes.length} nodes, ${edges.length} edges`,
    });
  } catch (err) {
    console.error('build error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── GET /api/graph/commits ────────────────────────────────────────────────────
router.get('/commits', async (req, res) => {
  const projectId = req.query.projectId || 'devex-hub';
  try {
    const docs = await CommitImpact.find({ projectId }).sort({ timestamp: -1 }).limit(20);
    return res.json(docs.map(toUICommit));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── GET /api/graph/diff/:hash ─────────────────────────────────────────────────
router.get('/diff/:hash', async (req, res) => {
  const { hash } = req.params;
  try {
    const diff = execSync(`git diff ${hash}~1 ${hash}`, {
      cwd: PROJECT_ROOT, encoding: 'utf8', maxBuffer: 3 * 1024 * 1024,
    });
    return res.json({ diff });
  } catch {
    try {
      // Fallback: git show (works for initial commit)
      const diff = execSync(`git show ${hash}`, {
        cwd: PROJECT_ROOT, encoding: 'utf8', maxBuffer: 3 * 1024 * 1024,
      });
      return res.json({ diff });
    } catch (e2) {
      return res.status(500).json({ error: 'Could not retrieve diff: ' + e2.message });
    }
  }
});

// ── POST /api/graph/trigger-scan ─────────────────────────────────────────────
router.post('/trigger-scan', async (req, res) => {
  const { projectId = 'devex-hub' } = req.body;
  try {
    // Ensure topology exists (rebuild if stale > 10 min)
    let topo = await GraphTopology.findOne({ projectId }).sort({ builtAt: -1 });
    const staleMs = 10 * 60 * 1000;
    if (!topo || (Date.now() - topo.builtAt.getTime()) > staleMs) {
      const { nodes, edges } = scanProjectNodes();
      await GraphTopology.deleteMany({ projectId });
      topo = await GraphTopology.create({ projectId, nodes, edges });
    }
    const { nodes, edges } = topo;

    // ── Get real git log ────────────────────────────────────────────────────
    let gitLog = '';
    try {
      gitLog = execSync('git log --format="%H|%h|%s|%an|%ar" -15', {
        cwd: PROJECT_ROOT, encoding: 'utf8',
      });
    } catch {
      // No git history — return existing commits + current topology
      const existing = await CommitImpact.find({ projectId }).sort({ timestamp: -1 }).limit(20);
      return res.json({ commits: existing.map(toUICommit), topology: { nodes, edges }, newlyAnalyzed: 0 });
    }

    const logLines = gitLog.trim().split('\n').filter(Boolean);
    let newlyAnalyzed = 0;

    for (const line of logLines) {
      const parts = line.split('|');
      if (parts.length < 5) continue;
      const [fullHash, shortHash, message, author, timeAgo] = parts;

      // Skip already-analyzed commits
      const exists = await CommitImpact.findOne({ projectId, commitHash: fullHash });
      if (exists) continue;

      // Get changed files + diff
      let changedFiles = [];
      let diff = '';
      try {
        changedFiles = execSync(`git diff ${fullHash}~1 ${fullHash} --name-only`, {
          cwd: PROJECT_ROOT, encoding: 'utf8', maxBuffer: 512 * 1024,
        }).trim().split('\n').filter(Boolean);
        diff = execSync(`git diff ${fullHash}~1 ${fullHash}`, {
          cwd: PROJECT_ROOT, encoding: 'utf8', maxBuffer: 3 * 1024 * 1024,
        });
      } catch {
        try {
          diff = execSync(`git show ${fullHash} --stat`, { cwd: PROJECT_ROOT, encoding: 'utf8' });
        } catch { /* skip */ }
      }

      // ── Groq analysis ─────────────────────────────────────────────────────
      let analysis = {
        targetNodeId:    'express-backend',
        affectedNodeIds: [],
        isBreaking:      false,
        severity:        'NONE',
        changeType:      'FEATURE_ADD',
        description:     'Routine commit — no breaking changes detected.',
      };
      try {
        analysis = await analyzeWithGroq(diff, changedFiles, nodes);
      } catch (groqErr) {
        console.warn('Groq analysis skipped for', shortHash, '—', groqErr.message);
      }

      // BFS to compute affected edge IDs from the graph topology
      let affectedEdgeIds = [];
      if (analysis.targetNodeId) {
        const bfs = bfsImpact(analysis.targetNodeId, edges);
        affectedEdgeIds = bfs.affectedEdges;
        // Merge Groq-identified nodes with BFS nodes
        analysis.affectedNodeIds = [
          ...new Set([...(analysis.affectedNodeIds || []), ...bfs.affectedNodes]),
        ];
      }

      const status = analysis.isBreaking
        ? 'breaking'
        : (analysis.severity && analysis.severity !== 'NONE' && analysis.severity !== 'LOW')
          ? 'warning'
          : 'clean';

      try {
        await CommitImpact.create({
          projectId, commitHash: fullHash, shortHash,
          message: message || '(no message)',
          author:  author  || 'unknown',
          time:    timeAgo || 'recently',
          files:   changedFiles,
          status,
          severity:        status === 'clean' ? null : analysis.severity,
          changeType:      analysis.changeType,
          description:     analysis.description,
          targetNodeId:    analysis.targetNodeId,
          affectedNodeIds: analysis.affectedNodeIds || [],
          affectedEdgeIds,
          atRiskCount:     (analysis.affectedNodeIds || []).length,
          rawDiff:         diff.slice(0, 12000),
        });
        newlyAnalyzed++;
      } catch (dbErr) {
        if (dbErr.code !== 11000) console.error('DB insert error:', dbErr.message);
        // Silently skip duplicate key errors
      }
    }

    const allCommits = await CommitImpact.find({ projectId }).sort({ timestamp: -1 }).limit(20);
    return res.json({
      commits:       allCommits.map(toUICommit),
      topology:      { nodes, edges },
      newlyAnalyzed,
    });
  } catch (err) {
    console.error('trigger-scan error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
