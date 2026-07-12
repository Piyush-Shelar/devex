#!/usr/bin/env node
/**
 * ╔══════════════════════════════════════════════════════════════╗
 *  DevEx Hub — CLI One-Time Setup
 *  Authenticates with the DevEx Hub API and saves your JWT token
 *  to ~/.devex-config.json so the pre-commit hook can use it.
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

const CONFIG_FILE = path.join(os.homedir(), '.devex-config.json');
const API_BASE    = process.env.DEVEX_API_URL || 'http://localhost:5000';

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

async function main() {
  console.log('');
  console.log(`${C.bold}${C.blue}╔══════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.bold}${C.blue}║  DevEx Hub — Pre-commit Hook Setup           ║${C.reset}`);
  console.log(`${C.bold}${C.blue}╚══════════════════════════════════════════════╝${C.reset}`);
  console.log('');
  console.log(`  This saves your credentials so the pre-commit hook can`);
  console.log(`  automatically validate your environment on every git commit.\n`);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((r) => rl.question(q, r));

  let apiBase = await ask(`  API URL  [${API_BASE}]: `);
  apiBase = apiBase.trim() || API_BASE;

  const username = (await ask('  Username : ')).trim();
  const password = (await ask('  Password : ')).trim();

  let projectDefault = path.basename(process.cwd());
  const project = (await ask(`  Project  [${projectDefault}]: `)).trim() || projectDefault;

  rl.close();

  console.log(`\n  ${C.dim}Authenticating with DevEx Hub…${C.reset}`);

  let response;
  try {
    response = await post(`${apiBase}/api/auth/login`, { username, password });
  } catch (err) {
    console.error(`\n${C.red}  ✗ Cannot reach API at ${apiBase}${C.reset}`);
    console.error(`    ${err.message}`);
    console.error(`\n  Make sure the DevEx Hub backend is running (npm start in /backend)\n`);
    process.exit(1);
  }

  if (response.status !== 200 || !response.body.token) {
    const msg = response.body?.error || response.body?.message || 'Invalid credentials';
    console.error(`\n${C.red}  ✗ Login failed: ${msg}${C.reset}\n`);
    process.exit(1);
  }

  const { token, user } = response.body;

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
  console.log(`${C.green}  ✓ Saved to: ${CONFIG_FILE}${C.reset}`);
  console.log('');
  console.log(`  ${C.bold}Logged in as:${C.reset}  ${config.name} (@${config.username}) [${config.role}]`);
  console.log(`  ${C.bold}Project:${C.reset}       ${config.project}`);
  console.log(`  ${C.bold}Machine:${C.reset}       ${config.machine}`);
  console.log('');
  console.log(`${C.bold}  ─── Install the pre-commit hook into your repo ───${C.reset}`);
  console.log('');
  console.log(`  ${C.cyan}Mac / Linux:${C.reset}`);
  console.log(`    cp devex-hook/devex-preflight.js .git/hooks/pre-commit`);
  console.log(`    chmod +x .git/hooks/pre-commit`);
  console.log('');
  console.log(`  ${C.cyan}Windows (PowerShell):${C.reset}`);
  console.log(`    Copy-Item devex-hook\\devex-preflight.js .git\\hooks\\pre-commit`);
  console.log('');
  console.log(`  ${C.bold}Test it now:${C.reset}  git commit --allow-empty -m "test: devex hook"`);
  console.log('');
}

main().catch((err) => {
  console.error(`\nSetup error: ${err.message}\n`);
  process.exit(1);
});
