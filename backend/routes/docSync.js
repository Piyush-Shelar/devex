'use strict';
/**
 * docSync.js — Express router
 * AI-powered documentation drift detection via Groq (llama-3.3-70b-versatile).
 *
 * Routes:
 *   POST /api/docs/analyze-drift      ← called by local git hook agent
 *   POST /api/docs/trigger-check      ← manual trigger from React UI
 *   GET  /api/docs/latest/:projectId  ← fetch most recent drift log
 *   GET  /api/docs/history/:projectId ← fetch last 20 drift logs
 *   PUT  /api/docs/update-readme      ← save README + mark Resolved
 *   PUT  /api/docs/dismiss/:logId     ← mark Dismissed
 */
const express      = require('express');
const router       = express.Router();
const Groq         = require('groq-sdk');
const { execSync } = require('child_process');
const fs           = require('fs');
const path         = require('path');
const DocDriftLog  = require('../models/DocDriftLog');

// ── Groq client (lazy-init so missing key gives a clean error) ────────────────
function getGroqClient() {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY environment variable is not set in backend/.env');
  return new Groq({ apiKey: key });
}

// ── Shared: call Groq LLM for drift analysis ──────────────────────────────────
async function analyzeWithGroq(commitDiff, readmeContent) {
  const groq = getGroqClient();

  const systemPrompt = `You are an automated DevEx Documentation Quality Auditor.
Your job is to compare a Git commit diff against a project README.md and identify documentation gaps.

Rules:
- Only flag things that are GENUINELY absent from the README (new API routes, new DB fields, new env variables, new CLI commands).
- Do NOT flag internal refactors, test changes, or minor style edits.
- If nothing is missing, set hasDrift to false and suggestedDocPatch to "".
- Keep explanation concise (2-3 sentences max).
- suggestedDocPatch must be valid Markdown that can be directly appended to README.md.
- Return ONLY a valid JSON object — no extra text, no markdown fences.

Required JSON schema:
{
  "hasDrift": boolean,
  "explanation": "string",
  "suggestedDocPatch": "string"
}`;

  const userPrompt = `=== GIT COMMIT DIFF ===
${commitDiff}

=== CURRENT README.md ===
${readmeContent}`;

  const completion = await groq.chat.completions.create({
    model:           'openai/gpt-oss-20b',   // confirmed available on this Groq account
    response_format: { type: 'json_object' },
    temperature:     0.1,
    max_tokens:      1024,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt   },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';
  return JSON.parse(raw);
}

// ── POST /api/docs/analyze-drift ──────────────────────────────────────────────
// Called by the local devex-doc-hook.js git hook agent
router.post('/analyze-drift', async (req, res) => {
  const { projectId, author, commitHash, commitMessage, commitDiff, readmeContent } = req.body;

  if (!projectId || !commitDiff || !readmeContent) {
    return res.status(400).json({
      error: 'Missing required fields: projectId, commitDiff, readmeContent',
    });
  }

  try {
    const parsed = await analyzeWithGroq(commitDiff, readmeContent);

    const log = await DocDriftLog.create({
      projectId,
      author:            author        || 'unknown',
      commitHash:        commitHash    || 'unknown',
      commitMessage:     commitMessage || '',
      commitDiff,
      currentReadme:     readmeContent,
      hasDrift:          !!parsed.hasDrift,
      explanation:       parsed.explanation       || '',
      suggestedDocPatch: parsed.suggestedDocPatch || '',
      status: 'Pending',
    });

    return res.json(log);
  } catch (err) {
    console.error('analyze-drift error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/docs/trigger-check ─────────────────────────────────────────────
// Manual trigger from the React UI — runs git diff on the server, reads README,
// calls Groq, persists result.
router.post('/trigger-check', async (req, res) => {
  const { projectId = 'devex-hub', author } = req.body;

  // backend/ lives inside the project, so project root is two levels up
  const projectRoot = path.resolve(__dirname, '..', '..');

  try {
    // ── capture git diff ─────────────────────────────────────────────────────
    let commitDiff    = '';
    let commitHash    = 'unknown';
    let commitMessage = '';

    try {
      commitDiff = execSync('git diff HEAD~1 HEAD', {
        cwd: projectRoot, encoding: 'utf8', maxBuffer: 5 * 1024 * 1024,
      });
    } catch {
      try {
        commitDiff = execSync('git diff --staged', {
          cwd: projectRoot, encoding: 'utf8', maxBuffer: 5 * 1024 * 1024,
        });
      } catch { commitDiff = '(no diff available)'; }
    }

    try { commitHash    = execSync('git rev-parse --short HEAD', { cwd: projectRoot, encoding: 'utf8' }).trim(); } catch {}
    try { commitMessage = execSync('git log -1 --pretty=%s',    { cwd: projectRoot, encoding: 'utf8' }).trim(); } catch {}

    // ── read README.md ───────────────────────────────────────────────────────
    const readmePath    = path.join(projectRoot, 'README.md');
    const readmeContent = fs.existsSync(readmePath)
      ? fs.readFileSync(readmePath, 'utf8')
      : '(README.md not found in project root)';

    // Groq context limit guard (~6 k tokens each)
    const diff   = commitDiff.length   > 10000 ? commitDiff.slice(0, 10000)   + '\n...(truncated)' : commitDiff;
    const readme = readmeContent.length > 6000  ? readmeContent.slice(0, 6000) + '\n...(truncated)' : readmeContent;

    const parsed = await analyzeWithGroq(diff, readme);

    const resolvedAuthor = author || process.env.USERNAME || process.env.USER || 'devex-ui';

    const log = await DocDriftLog.create({
      projectId,
      author:            resolvedAuthor,
      commitHash,
      commitMessage,
      commitDiff:        diff,
      currentReadme:     readme,
      hasDrift:          !!parsed.hasDrift,
      explanation:       parsed.explanation       || '',
      suggestedDocPatch: parsed.suggestedDocPatch || '',
      status: 'Pending',
    });

    return res.json(log);
  } catch (err) {
    console.error('trigger-check error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── GET /api/docs/latest/:projectId ──────────────────────────────────────────
router.get('/latest/:projectId', async (req, res) => {
  try {
    const log = await DocDriftLog
      .findOne({ projectId: req.params.projectId })
      .sort({ timestamp: -1 });
    if (!log) return res.status(404).json({ error: 'No drift log found for this project.' });
    return res.json(log);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── GET /api/docs/history/:projectId ─────────────────────────────────────────
router.get('/history/:projectId', async (req, res) => {
  try {
    const logs = await DocDriftLog
      .find({ projectId: req.params.projectId })
      .sort({ timestamp: -1 })
      .limit(20);
    return res.json(logs);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/docs/update-readme ───────────────────────────────────────────────
router.put('/update-readme', async (req, res) => {
  const { projectId = 'devex-hub', updatedReadme, logId } = req.body;
  if (!updatedReadme) return res.status(400).json({ error: 'updatedReadme is required.' });

  try {
    // Attempt to write real README.md to project root
    const projectRoot = path.resolve(__dirname, '..', '..');
    const readmePath  = path.join(projectRoot, 'README.md');
    try { fs.writeFileSync(readmePath, updatedReadme, 'utf8'); } catch (e) {
      console.warn('Could not write README.md to disk:', e.message);
    }

    const filter  = logId ? { _id: logId } : { projectId };
    const updated = await DocDriftLog.findOneAndUpdate(
      filter,
      { status: 'Resolved', currentReadme: updatedReadme },
      { new: true, sort: { timestamp: -1 } }
    );

    return res.json({ success: true, log: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/docs/dismiss/:logId ─────────────────────────────────────────────
router.put('/dismiss/:logId', async (req, res) => {
  try {
    const log = await DocDriftLog.findByIdAndUpdate(
      req.params.logId,
      { status: 'Dismissed' },
      { new: true }
    );
    if (!log) return res.status(404).json({ error: 'Log not found.' });
    return res.json(log);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
