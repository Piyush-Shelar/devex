#!/usr/bin/env node
/**
 * ╔══════════════════════════════════════════════════════════════╗
 *  DevEx Hub — CLI One-Time Setup
 *  Authenticates, saves your token, and installs the git hook.
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Usage:  node devex-hook/devex-setup.js
 */

'use strict';

const readline = require('readline');
const http     = require('http');
const https    = require('https');
const fs       = require('fs');
const path     = require('path');
const os       = require('os');

const CONFIG_FILE  = path.join(os.homedir(), '.devex-config.json');
const API_BASE     = process.env.DEVEX_API_URL || 'http://localhost:5000';
// Absolute path to the .cjs runner — always CommonJS regardless of package.json
const PREFLIGHT    = path.resolve(__dirname, 'devex-preflight.cjs');

const C = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
  red:    '\x1b[31m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  blue:   '\x1b[34m',
  cyan:   '\x1b[36m',
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function post(url, payload) {
  return new Promise((resolve, reject) => {
    const body    = JSON.stringify(payload);
    const parsed  = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const options = {
      hostname: parsed.hostname,
      port:     parsed.port || (isHttps ? 443 : 80),
      path:     parsed.pathname,
      method:   'POST',
      headers: {
        'Content-Type':   'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };
    const lib = isHttps ? https : http;
    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data',  (chunk) => { data += chunk; });
      res.on('end', () => {
        try   { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/** Walk up from `dir` until we find a .git folder, return its path or null */
function findGitDir(dir) {
  const candidate = path.join(dir, '.git');
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    return candidate;
  }
  const parent = path.dirname(dir);
  if (parent === dir) return null;   // reached filesystem root
  return findGitDir(parent);
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('');
  console.log(`${C.bold}${C.blue}╔══════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.bold}${C.blue}║  DevEx Hub — Pre-commit Hook Setup           ║${C.reset}`);
  console.log(`${C.bold}${C.blue}╚══════════════════════════════════════════════╝${C.reset}`);
  console.log('');
  console.log(`  Authenticates you with the DevEx Hub API and installs`);
  console.log(`  the git pre-commit hook into this repository.\n`);

  const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((r) => rl.question(q, r));

  // ── Gather inputs ──────────────────────────────────────────────────────────
  let apiBase = (await ask(`  API URL  [${API_BASE}]: `)).trim() || API_BASE;
  const username = (await ask('  Username : ')).trim();
  const password = (await ask('  Password : ')).trim();
  const projectDefault = path.basename(process.cwd());
  const project = (await ask(`  Project  [${projectDefault}]: `)).trim() || projectDefault;
  rl.close();

  // ── Authenticate ───────────────────────────────────────────────────────────
  console.log(`\n  ${C.dim}Authenticating with DevEx Hub…${C.reset}`);

  let response;
  try {
    response = await post(`${apiBase}/api/auth/login`, { username, password });
  } catch (err) {
    console.error(`\n${C.red}  ✗ Cannot reach API at ${apiBase}${C.reset}`);
    console.error(`    ${err.message}`);
    console.error(`\n  Make sure the backend is running:  cd backend && node index.js\n`);
    process.exit(1);
  }

  if (response.status !== 200 || !response.body.token) {
    const msg = response.body?.error || response.body?.message || 'Invalid credentials';
    console.error(`\n${C.red}  ✗ Login failed: ${msg}${C.reset}\n`);
    process.exit(1);
  }

  const { token, user } = response.body;

  // ── Save config ────────────────────────────────────────────────────────────
  const config = {
    token,
    username:  user?.username || username,
    name:      user?.name     || username,
    role:      user?.role     || 'employee',
    project,
    apiBase,
    savedAt:   new Date().toISOString(),
    machine:   os.hostname(),
  };

  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');

  console.log('');
  console.log(`${C.green}${C.bold}  ✓ Authentication successful!${C.reset}`);
  console.log(`${C.green}  ✓ Credentials saved to: ${CONFIG_FILE}${C.reset}`);
  console.log('');
  console.log(`  ${C.bold}Logged in as:${C.reset}  ${config.name} (@${config.username}) [${config.role}]`);
  console.log(`  ${C.bold}Project:${C.reset}       ${config.project}`);
  console.log(`  ${C.bold}Machine:${C.reset}       ${config.machine}`);

  // ── Auto-install the git hook ──────────────────────────────────────────────
  console.log('');
  console.log(`${C.bold}  ─── Installing git pre-commit hook ───${C.reset}`);

  const gitDir = findGitDir(process.cwd());

  if (!gitDir) {
    console.log(`\n${C.yellow}  ⚠ No .git directory found in this folder or its parents.${C.reset}`);
    console.log(`  Run this script from inside a git repository.\n`);
    process.exit(0);
  }

  // The hook is a small shell script that calls our .cjs runner.
  // Using a shell wrapper means the .cjs file keeps its extension
  // and is always treated as CommonJS by Node.js.
  const hooksDir = path.join(gitDir, 'hooks');
  if (!fs.existsSync(hooksDir)) fs.mkdirSync(hooksDir, { recursive: true });

  const hookPath   = path.join(hooksDir, 'pre-commit');
  // Use forward slashes so Git Bash on Windows can read the path
  const scriptPath = PREFLIGHT.replace(/\\/g, '/');

  const hookContent = [
    '#!/bin/sh',
    '# DevEx Hub — Environment Guardian (auto-installed by devex-setup.js)',
    `node "${scriptPath}"`,
    '',
  ].join('\n');

  fs.writeFileSync(hookPath, hookContent, { encoding: 'utf8' });

  // Make executable on Mac/Linux (no-op on Windows, Git reads it anyway)
  try { fs.chmodSync(hookPath, 0o755); } catch (_) {}

  console.log(`${C.green}  ✓ Hook installed: ${hookPath}${C.reset}`);
  console.log('');
  console.log(`${C.bold}${C.green}  All done! Try it:${C.reset}`);
  console.log(`  git commit --allow-empty -m "test: devex hook"`);
  console.log('');
  console.log(`  ${C.green}✓ Pass${C.reset}  → commit proceeds normally`);
  console.log(`  ${C.red}⛔ Drift${C.reset} → commit is blocked, alert appears in DevEx Dashboard`);
  console.log('');
}

main().catch((err) => {
  console.error(`\nSetup error: ${err.message}\n`);
  process.exit(1);
});
