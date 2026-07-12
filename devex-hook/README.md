# DevEx Hub — Git Pre-commit Hook

Automatically validates your **local runtime environment** against the admin-published **System Outline** in MongoDB before every `git commit`.

If your versions don't match, the commit is **blocked immediately** and an alert appears both in your terminal and on the DevEx Hub Dashboard → **Local Git Enforcement Stream**.

---

## Quick Setup (2 steps, once per machine)

### Step 1 — Authenticate & save credentials

```bash
node devex-hook/devex-setup.js
```

Enter your DevEx Hub **username**, **password**, and **project name** when prompted.  
Your JWT token is saved to `~/.devex-config.json`.

---

### Step 2 — Install the hook into your repo

**Mac / Linux:**
```bash
cp devex-hook/devex-preflight.js .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

**Windows (PowerShell):**
```powershell
Copy-Item devex-hook\devex-preflight.js .git\hooks\pre-commit
```

---

## How it works

```
git commit -m "feat: my feature"
         │
         ▼
  [.git/hooks/pre-commit]
  devex-preflight.js runs automatically
         │
         ├─ Detects: node -v, java -version, python --version
         │
         ├─ POST /api/env/checks  ──►  DevEx Hub API  ──►  MongoDB
         │                              (compares against System Outline)
         │
         ├─ PASS  ──► ✓ Green log in Dashboard  ──► commit proceeds
         │
         └─ DRIFT ──► ⛔ Red alert in terminal
                      ⛔ Red card in Dashboard "Enforcement Stream"
                      Commit ABORTED (exit code 1)
```

---

## Terminal output examples

### ✅ Pass
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  DevEx Hub — Pre-flight Environment Guardian
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Developer : Alice Smith
  Machine   : MacBook-Pro-Alice.local
  Node.js   : v20.11.0
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Checking against System Outline on MongoDB…  ✓ COMPLIANT

  ✓  All runtime versions match the System Outline
  Commit authorized. Proceeding…
```

### ⛔ Blocked
```
  Checking against System Outline on MongoDB…  ✗ DRIFT DETECTED

  ⛔  COMMIT BLOCKED — Environment Drift Detected
  ──────────────────────────────────────────────────
  Developer : Alice Smith (@alice)
  Machine   : MacBook-Pro-Alice.local
  ──────────────────────────────────────────────────

  ✗  NODE.JS VERSION MISMATCH
     Local    →  v21.2.0
     Required →  >=18.0.0 <21.0.0

  Commit aborted. Fix your runtime environment, then retry.

  💡 Node.js fix:
     nvm install 20 && nvm use 20

  This event has been logged to the DevEx Hub Dashboard.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
error: pre-commit hook exited with code 1
```

---

## Configuration

| File | Purpose |
|------|---------|
| `~/.devex-config.json` | Saved credentials (auto-created by setup script) |
| `DEVEX_API_URL` env var | Override API base URL (default: `http://localhost:5000`) |

---

## Uninstall
```bash
rm .git/hooks/pre-commit
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `Not configured` warning | Run `node devex-hook/devex-setup.js` |
| `Token expired` | Re-run setup script |
| `Could not reach API` | Start the backend: `cd backend && node index.js` |
| Hook not running | Ensure the file has execute permission (`chmod +x .git/hooks/pre-commit`) |
