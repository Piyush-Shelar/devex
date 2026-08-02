#!/usr/bin/env node
/**
 * ╔══════════════════════════════════════════════════════════════╗
 *  DevEx Hub — Git Pre-commit Environment Guardian
 *  Automatically validates local runtime versions against the
 *  admin-published System Outline in MongoDB before every commit.
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * INSTALLATION (run once per repo):
 *   Mac / Linux:
 *     cp devex-preflight.js .git/hooks/pre-commit
 *     chmod +x .git/hooks/pre-commit
 *
 *   Windows PowerShell:
 *     Copy-Item devex-hook\devex-preflight.js .git\hooks\pre-commit
 *
 * FIRST-TIME AUTH (run once per machine):
 *     node devex-hook/devex-setup.js
 */

'use strict';

const { spawnSync } = require('child_process');
const http  = require('http');
const https = require('https');
const fs    = require('fs');
const path  = require('path');
const os    = require('os');


// ── Config ──────────────────────────────────────────────────────────────────
const CONFIG_FILE = path.join(os.homedir(), '.devex-config.json');
const API_BASE    = process.env.DEVEX_API_URL || 'http://localhost:5000';

// ── Terminal colours ─────────────────────────────────────────────────────────
const C = {
  reset:    '\x1b[0m',
  bold:     '\x1b[1m',
  dim:      '\x1b[2m',
  red:      '\x1b[31m',
  green:    '\x1b[32m',
  yellow:   '\x1b[33m',
  blue:     '\x1b[34m',
  magenta:  '\x1b[35m',
  cyan:     '\x1b[36m',
  white:    '\x1b[37m',
  bgRed:    '\x1b[41m',
  bgGreen:  '\x1b[42m',
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function readConfig() {
  try   { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); }
  catch { return null; }
}

/** Run a command and extract a version string like "20.11.0" from its output */
function detectVersion(cmd, args) {
  try {
    const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 6000, shell: true });
    const out = ((r.stdout || '') + (r.stderr || '')).trim();
    // Match patterns like: "20.11.0", "v20.11.0", "17.0.9", "3.11.4"
    const match = out.match(/(\d+\.\d+\.?\d*)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** HTTP/HTTPS POST returning a Promise<{status, body}> */
function post(url, payload, token) {
  return new Promise((resolve, reject) => {
    const body    = JSON.stringify(payload);
    const parsed  = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const options = {
      hostname: parsed.hostname,
      port:     parsed.port || (isHttps ? 443 : 80),
      path:     parsed.pathname + parsed.search,
      method:   'POST',
      headers: {
        'Content-Type':   'application/json',
        'Content-Length': Buffer.byteLength(body),
        'Authorization':  `Bearer ${token}`,
      },
    };
    const lib = isHttps ? https : http;
    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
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

function hr(char = '━', len = 58) {
  return char.repeat(len);
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {

  // ── 1. Load saved credentials ─────────────────────────────────────────────
  const config = readConfig();
  if (!config || !config.token) {
    console.log(
      `\n${C.yellow}${C.bold}⚠  DevEx Hook: Not configured.${C.reset}\n` +
      `   Run setup first:  ${C.cyan}node devex-hook/devex-setup.js${C.reset}\n` +
      `   Then retry your commit.\n`
    );
    // Exit 0 — don't block commits on un-set-up machines
    process.exit(0);
  }

  // ── 2. Auto-detect local runtime versions ─────────────────────────────────
  const nodeVer   = process.version;                                      // always available
  const javaVer   = detectVersion('java',    ['-version']);
  const pythonVer = detectVersion('python3', ['--version'])
                 || detectVersion('python',  ['--version']);

  const deviceName   = os.hostname();
  const projectName  = config.project || path.basename(process.cwd());
  const apiBase      = config.apiBase  || API_BASE;

  // ── 3. Print pre-check banner ─────────────────────────────────────────────
  console.log('');
  console.log(`${C.blue}${C.bold}${hr()}${C.reset}`);
  console.log(`${C.bold}  DevEx Hub — Pre-flight Environment Guardian${C.reset}`);
  console.log(`${C.blue}${hr()}${C.reset}`);
  console.log(`${C.dim}  Developer : ${config.name || config.username}${C.reset}`);
  console.log(`${C.dim}  Machine   : ${deviceName}${C.reset}`);
  console.log(`${C.dim}  Project   : ${projectName}${C.reset}`);
  console.log(`${C.dim}  Node.js   : ${nodeVer}${C.reset}`);
  if (javaVer)   console.log(`${C.dim}  Java      : ${javaVer}${C.reset}`);
  if (pythonVer) console.log(`${C.dim}  Python    : ${pythonVer}${C.reset}`);
  console.log(`${C.blue}${hr()}${C.reset}`);
  process.stdout.write(`  Checking against System Outline on MongoDB… `);

  // ── 4. Submit check to DevEx Hub API ──────────────────────────────────────
  let result;
  try {
    const res = await post(
      `${apiBase}/api/env/checks`,
      {
        targetProject: projectName,
        deviceName,
        localEnv: {
          node:   nodeVer,
          java:   javaVer   || undefined,
          python: pythonVer || undefined,
        },
      },
      config.token
    );

    if (res.status === 401 || res.status === 403) {
      console.log(`${C.yellow}⚠ Token expired${C.reset}`);
      console.log(
        `\n${C.yellow}  Session expired. Re-run:  ${C.cyan}node devex-hook/devex-setup.js${C.reset}\n`
      );
      process.exit(0);
    }

    result = res.body;
  } catch (err) {
    console.log(`${C.yellow}⚠ Offline${C.reset}`);
    console.log(
      `\n${C.yellow}  Could not reach DevEx API (${err.message}).` +
      `\n  Skipping check — commit will proceed.${C.reset}\n`
    );
    process.exit(0); // Don't block on network errors
  }

  // ── 5a. PASS ──────────────────────────────────────────────────────────────
  if (result.status === 'pass') {
    console.log(`${C.green}${C.bold}✓ COMPLIANT${C.reset}`);
    console.log('');
    console.log(`${C.bgGreen}${C.bold}  ✓  All runtime versions match the System Outline  ${C.reset}`);
    console.log(`${C.green}  Commit authorized. Proceeding…${C.reset}`);
    console.log('');
    process.exit(0);
  }

  // ── 5b. DRIFT — block the commit ─────────────────────────────────────────
  console.log(`${C.red}${C.bold}✗ DRIFT DETECTED${C.reset}`);
  console.log('');
  console.log(`${C.bgRed}${C.bold}  ⛔  COMMIT BLOCKED — Environment Drift Detected  ${C.reset}`);
  console.log(`${C.red}${hr('─')}${C.reset}`);
  console.log(`${C.dim}  Developer : ${config.name || config.username} (@${config.username})${C.reset}`);
  console.log(`${C.dim}  Machine   : ${deviceName}${C.reset}`);
  console.log(`${C.dim}  Project   : ${projectName}${C.reset}`);
  console.log(`${C.red}${hr('─')}${C.reset}`);

  for (const d of result.driftDetails || []) {
    const label = d.runtime === 'node'
      ? 'Node.js'
      : d.runtime.charAt(0).toUpperCase() + d.runtime.slice(1);
    console.log('');
    console.log(`${C.red}${C.bold}  ✗  ${label.toUpperCase()} VERSION MISMATCH${C.reset}`);
    console.log(`${C.yellow}     Local    →  ${d.local}${C.reset}`);
    console.log(`${C.green}     Required →  ${d.required}${C.reset}`);
  }

  console.log('');
  console.log(`${C.red}${C.bold}  Commit aborted.${C.reset} Fix your runtime environment, then retry.`);
  console.log('');

  // Print runtime-specific hints
  const driftRuntimes = (result.driftDetails || []).map(d => d.runtime);
  const nodeDrift = result.driftDetails?.find(d => d.runtime === 'node');
  const javaDrift = result.driftDetails?.find(d => d.runtime === 'java');
  const pyDrift   = result.driftDetails?.find(d => d.runtime === 'python');

  if (nodeDrift) {
    console.log(`${C.cyan}  💡 Node.js fix:${C.reset}`);
    const required = nodeDrift.required.match(/(\d+)/)?.[1] || '20';
    console.log(`     nvm install ${required} && nvm use ${required}`);
    console.log(`     Or download from: https://nodejs.org/`);
  }
  if (javaDrift) {
    console.log(`${C.cyan}  💡 Java fix:${C.reset}`);
    console.log(`     Use SDKMAN:  sdk install java`);
    console.log(`     Or download: https://adoptium.net/`);
  }
  if (pyDrift) {
    console.log(`${C.cyan}  💡 Python fix:${C.reset}`);
    console.log(`     pyenv install <version> && pyenv local <version>`);
  }

  console.log('');
  console.log(`${C.dim}  This event has been logged to the DevEx Hub Dashboard.${C.reset}`);
  console.log(`${C.red}${hr()}${C.reset}`);
  console.log('');

  // Exit code 1 = Git aborts the commit
  process.exit(1);
}

main().catch((err) => {
  // Never block a commit due to an unexpected script error
  console.error(`\nDevEx hook unexpected error: ${err.message}`);
  process.exit(0);
});
