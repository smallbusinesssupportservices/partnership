# partnership

## Mission Statement (TBD)

**Unified platform for AI-powered marketing content generation and landing page creation.**

This repo merges two complementary systems:
- **PageForge**: AI-driven landing page generator (Python/FastAPI with CrewAI orchestration)
- **AgentArmy**: Multi-tenant marketing content platform (TypeScript/React with A/B testing and multi-platform publishing)

**Goal**: Create a seamless unified app where users can:
1. Generate landing pages via AI
2. Create and A/B test marketing content
3. Publish to multiple platforms
4. Track performance metrics
5. Manage campaigns end-to-end

**Current Status**: Discovery phase - API mapping, hosting strategy, and architectural decisions in progress.

---

## Team Coordination

### How to Stay Synchronized

With 2 people working on this repo, use these practices to avoid conflicts and duplicate work:

#### 1. Check WORKING.md Before Starting
Review `WORKING.md` to see what your partner is currently working on:
```bash
cat WORKING.md
```

#### 2. Update WORKING.md When You Start a Task
Add your name, branch, and task. Update status throughout the day.

#### 3. Branch Naming Convention
Use clear, descriptive branch names:
```
feat/feature-name           # New feature
fix/bug-description         # Bug fix
chore/task-description      # Maintenance/chores
docs/what-updated           # Documentation
```

#### 4. Check Current Branches Before Creating New Ones
```bash
git branch --no-merged main    # See what's currently in progress
```

### WORKING.md Template

Keep this file updated during active development:

```markdown
# Current Work

Last updated: [date & time]

## Developer 1 Name
- **Branch:** `[branch-name]`
- **Task:** [What are you working on?]
- **Status:** In Progress / Ready for Review / Blocked
- **Expected merge:** [date/timeline]
- **Notes:** [Any gotchas, dependencies, or things your partner should know]

## Developer 2 Name
- **Branch:** `[branch-name]`
- **Task:** [What are you working on?]
- **Status:** In Progress / Ready for Review / Blocked
- **Expected merge:** [date/timeline]
- **Notes:** [Any gotchas, dependencies, or things your partner should know]

## Recently Merged
- Branch name - Date merged
```

### Communication Best Practices

1. **Update WORKING.md daily** before you start work
2. **Use descriptive commit messages** so your partner understands what changed
3. **Pull before you push** to avoid merge conflicts:
   ```bash
   git pull origin main
   git pull origin {WORKING_BRANCH}
   ```
4. **Communicate blockers early** - update WORKING.md if you're stuck
5. **Review your partner's PRs promptly** to keep work moving

### Avoiding Conflicts

**Before you start editing a file:**
```bash
git log --oneline {filename}    # See recent changes to that file
git branch --contains {filename}  # See which branches touched it
```

**If you both modify the same file:**
1. Pull latest changes: `git pull origin main`
2. Resolve conflicts manually (talk to your partner)
3. Test thoroughly before pushing
4. Push with message explaining resolution


## Git Workflow

### Working Branch
- **Current branch:** `chore/project-discovery-and-standards`
- **Instant rollback:** `git revert <commit>` or `git checkout main`

### Create Branch
```bash
git checkout -b {WORKING_BRANCH}  # naming convention: feat/, fix/, chore/, etc.
git add .
git commit -m "fix/portal-bill-form"
git push -u origin {WORKING_BRANCH}
```

### Safe Working Practice
Snapshot files before major changes for easy rollback:
```bash
# Example: snapshot file before Google sign-in migration
cp public_html/portal/index.html public_html/portal/index.backup.html
git add public_html/portal/index.backup.html
git commit -m "chore: snapshot portal index before Google sign-in migration"
```

### Merge Into Main
```bash
git add .
git commit -m "{action}: {comment}"
# OR multi-line commit:
git commit -F- <<'EOF'
{multi-line message here}
EOF

git push -u origin {WORKING_BRANCH}

git checkout main
git pull origin main   # ensure main is up-to-date
git merge {WORKING_BRANCH}
git push origin main

git branch -d {WORKING_BRANCH}
git push origin --delete {WORKING_BRANCH}
```

### Merge Into Feature Branch
```bash
git checkout feature/permit-scraper-enhancement
git merge main
git push origin feature/permit-scraper-enhancement
```

#### Pending Feature Branches
- `feature/crewai-migration-week5`
- `feature/gmail-addon`
- `feature/google-oauth-verification`
- `feature/jewelry-asset-management-storefront`

### Helpful Git Commands

| Command | Purpose |
|---------|---------|
| `git branch --merged main` | Branches fully merged into main |
| `git branch --no-merged main` | Branches NOT yet merged into main |
| `git diff main..feature-name` | Differences between main and branch |
| `git log main..feature-name` | Commits in branch but not in main |
| `git log --oneline --graph --all` | Visual branch history with merge relationships |