'use strict';
/**
 * devex-doc-hook.js — AI Doc-to-Code Drift Detection Agent
 * =========================================================
 * Runs in the developer's project directory (e.g. as a git pre-push hook
 * or a standalone CLI script: `node devex-hook/devex-doc-hook.js`).
 *
 * What it does:
 *   1. Captures the real git diff of the latest commit.
 *   2. Reads the local README.md.
 *   3. Collects commit metadata (hash, message, author).
 *   4. POSTs the payload to the DevEx Hub backend for Gemini LLM analysis.
 *   5. Prints a colour-coded terminal report.
 *
 * Usage (standalone):
 *   node devex-hook/devex-doc-hook.js
 *
 * Usage (as git pre-push hook):
 *   Copy this file to .git/hooks/pre-push and chmod +x it.
 *   The hook will run on every git push and block if drift is CRITICAL.
 */

const { execSync } = require('child_process');
const fs           = require('fs');
const path         = require('path');

// Lazy-require so the script gives a friendly error if deps aren't installed.
let axios, chalk;
try {
  axios = require('axios');
  chalk = require('chalk');
} catch {
  console.error(
    '\n[devex-doc-hook] Missing dependencies. Run inside devex-hook/:\n' +
    '  npm install\n'
  );
  process.exit(1);
}

// ── Configuration ─────────────────────────────────────────────────────────────
const API_URL   = process.env.DEVEX_API_URL  || 'http://localhost:5000';
const PROJECT_ID = process.env.DEVEX_PROJECT  || path.basename(process.cwd());

// ── Helpers ───────────────────────────────────────────────────────────────────
function run(cmd, opts = {}) {
  return execSync(cmd, { encoding: 'utf8', cwd: opts.cwd || process.cwd(), stdio: ['pipe', 'pipe', 'pipe'] }).trim();
}

function tryRun(cmd, fallback = '') {
  try { return run(cmd); } catch { return fallback; }
}

// ── Step 1: Capture git diff ──────────────────────────────────────────────────
function getCommitDiff() {
  // Try latest commit diff first
  let diff = tryRun('git diff HEAD~1 HEAD');
  if (!diff) {
    // Fallback: staged changes
    diff = tryRun('git diff --staged');
  }
  if (!diff) {
    diff = tryRun('git show --stat HEAD');
  }
  return diff || '(no diff available — initial commit or empty repo)';
}

// ── Step 2: Read README.md ────────────────────────────────────────────────────
function getReadme() {
  const readmePath = path.join(process.cwd(), 'README.md');
  if (!fs.existsSync(readmePath)) {
    console.warn(chalk.yellow('  ⚠  README.md not found in project root. Creating placeholder…'));
    const placeholder = '# Project Documentation\n\n(No documentation yet.)\n';
    fs.writeFileSync(readmePath, placeholder, 'utf8');
    return placeholder;
  }
  return fs.readFileSync(readmePath, 'utf8');
}

// ── Step 3: Collect git metadata ──────────────────────────────────────────────
function getGitMeta() {
  return {
    commitHash:    tryRun('git rev-parse --short HEAD',  'unknown'),
    commitMessage: tryRun('git log -1 --pretty=%s',      'unknown'),
    author:        process.env.USERNAME || process.env.USER || tryRun('git config user.name', 'unknown'),
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log(chalk.blueBright('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold.blue('  🔍  DevEx Doc-to-Code Drift Agent'));
  console.log(chalk.blueBright('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'));

  // Gather data
  console.log(chalk.cyan('  →  Capturing git diff…'));
  const commitDiff    = getCommitDiff();
  const readmeContent = getReadme();
  const { commitHash, commitMessage, author } = getGitMeta();

  console.log(chalk.cyan(`  →  Commit : ${chalk.white(commitHash)} — ${chalk.white(commitMessage)}`));
  console.log(chalk.cyan(`  →  Author : ${chalk.white(author)}`));
  console.log(chalk.cyan(`  →  Diff   : ${chalk.white(commitDiff.split('\n').length)} lines`));
  console.log(chalk.cyan(`  →  README : ${chalk.white(readmeContent.split('\n').length)} lines\n`));

  // Spinner
  const spinChars = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let spinIdx = 0;
  const spinInterval = setInterval(() => {
    process.stdout.write(`\r  ${chalk.blue(spinChars[spinIdx % spinChars.length])}  Sending to Gemini LLM for analysis…`);
    spinIdx++;
  }, 80);

  // Send to backend
  let result;
  try {
    const response = await axios.post(
      `${API_URL}/api/docs/analyze-drift`,
      {
        projectId:     PROJECT_ID,
        author,
        commitHash,
        commitMessage,
        commitDiff:    commitDiff.length > 12000 ? commitDiff.slice(0, 12000) + '\n...(truncated)' : commitDiff,
        readmeContent: readmeContent.length > 8000 ? readmeContent.slice(0, 8000) + '\n...(truncated)' : readmeContent,
      },
      { timeout: 60000 }
    );
    result = response.data;
  } catch (err) {
    clearInterval(spinInterval);
    process.stdout.write('\r');
    const msg = err.response?.data?.error || err.message;
    console.error(chalk.red(`\n  ✗  Failed to reach DevEx Hub API: ${msg}`));
    console.error(chalk.yellow('     Make sure the backend is running: cd backend && node index.js\n'));
    process.exit(1);
  }

  clearInterval(spinInterval);
  process.stdout.write('\r');

  // ── Print results ──────────────────────────────────────────────────────────
  console.log(chalk.blueBright('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold('  📋  AI Drift Analysis Result'));
  console.log(chalk.blueBright('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'));

  if (!result.hasDrift) {
    console.log(chalk.green('  ✅  Documentation is IN SYNC with the latest commit.'));
    console.log(chalk.dim(`\n  ${result.explanation}\n`));
    console.log(chalk.green('  No README.md update required. Great work! 🎉\n'));
  } else {
    console.log(chalk.yellow('  ⚠   DOCUMENTATION DRIFT DETECTED\n'));
    console.log(chalk.white('  Explanation:'));
    console.log(chalk.dim(`    ${result.explanation}\n`));

    if (result.suggestedDocPatch) {
      console.log(chalk.cyan('  Suggested README.md patch:'));
      console.log(chalk.dim('  ─────────────────────────────────────────────'));
      result.suggestedDocPatch.split('\n').forEach(line => {
        console.log(chalk.dim('  ' + line));
      });
      console.log(chalk.dim('  ─────────────────────────────────────────────\n'));
    }

    console.log(chalk.yellow('  Open the DevEx Hub UI → Doc Sync Sentinel to review and apply the patch.\n'));
  }

  console.log(chalk.dim(`  Log ID : ${result._id}`));
  console.log(chalk.dim(`  Status : ${result.status}`));
  console.log(chalk.blueBright('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'));
}

main().catch(err => {
  console.error(chalk.red('\n  ✗  Unexpected error in devex-doc-hook:'), err.message);
  process.exit(1);
});
