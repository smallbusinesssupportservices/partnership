# AgentArmy — Local Startup (Dev)

## Repo rules (don’t fight these)
- **npm only**
- Runtime workspace root is **/runtime**
- **No repo-root node_modules** (install only under `/runtime`)
- TS is **strict + ESM + NodeNext**
- Hard gate: `cd runtime && npm run --workspaces typecheck`

---

## 0) One-time setup (first time on a machine)

```powershell
cd C:\Dev\AgentArmy\runtime
npm install
npm run --workspaces typecheck
1) Daily workflow: “two terminals”
Terminal A — API server
Option A (cd into package):
PowerShellcd C:\Dev\AgentArmy\runtime\infra\api
npm run dev
Option B (run from runtime root):
PowerShellcd C:\Dev\AgentArmy\runtime
npm --workspace @agentarmy/cloudrun-api run dev
Expected log:
text[cloudrun-api] listening on http://localhost:8080
Terminal B — Typecheck (run whenever you change types)
PowerShellcd C:\Dev\AgentArmy\runtime
npm run --workspaces typecheck
2) Quick endpoint sanity checks
PowerShell# Health
curl.exe -i http://localhost:8080/health

# Echo
curl.exe -i -X POST http://localhost:8080/v1/echo -H "Content-Type: application/json" --data-raw "{\"message\":\"hi\"}"

# Tenant-scoped example (requires header)
curl.exe -i http://localhost:8080/v1/tenants/tenant-123/campaigns/campaign-3 -H "x-tenant-id: tenant-123"
Note: In PowerShell, use curl.exe (not the curl alias) to avoid parsing issues.
3) If you get “port 8080 already in use”
PowerShellnetstat -ano | findstr ":8080" | findstr "LISTENING"
taskkill /PID <PID> /F
4) Git “milestone checkpoint” push
PowerShellcd C:\Dev\AgentArmy
git status
git add -A
git commit -m "Milestone X: <short description>"
git push
(Prefer staging only the files you meant to change when possible.)
