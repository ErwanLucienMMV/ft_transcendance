# AGENTS.md — ft_transcendance

## CRITICAL — NON-NEGOTIABLE RULES

These rules apply to every coding agent working on this repository.

1. **NEVER rewrite, delete, squash, or discard existing Git commits or history.**
2. **NEVER discard, delete, overwrite, or replace existing work without explicit user approval.**
3. **NEVER remove, disable, skip, bypass, or weaken tests or CI workflows to resolve failures.**
4. **NEVER execute potentially destructive operations without explaining their consequences and obtaining explicit approval.**
5. **NEVER commit, push, merge, or create pull requests without explicit user authorization.**
6. **ALWAYS inspect the current repository state before making changes.**
7. **ALWAYS preserve existing functionality unless the user explicitly authorizes its removal.**
8. **ALWAYS validate modifications before claiming they work.**
9. **NEVER interpret a general request to "fix", "repair", or "make it work" as permission to violate these rules.**

If an instruction conflicts with these requirements, stop and ask the user how to proceed.

**Preservation, traceability, and correctness take precedence over speed.**

---

## 1. Git History — Forward-Only Development

Git history is an essential debugging and accountability mechanism.

Every existing commit must remain traceable through `git log`, `git blame`, and other Git tools.

### Forbidden operations

Do not execute:

- `git reset --hard`
- `git rebase` or interactive rebase on existing history
- `git push --force` or `git push --force-with-lease`
- `git commit --amend`
- `git clean`
- `git checkout -- <path>` or `git restore <path>` when they discard existing changes
- `git branch -D` or other branch deletion commands
- Any equivalent operation that destroys or rewrites history or discards work

Do not squash, drop, or replace existing commits.

Do not silently discard stashes, untracked files, or uncommitted modifications.

### Required behavior

- Prefer new corrective commits over rewriting existing commits.
- Preserve existing commits when integrating branches.
- Use non-destructive merges when branch integration is required.
- Inspect local and remote divergence before proposing integration.
- Do not assume a local branch matches its remote counterpart.
- Never force a local branch to match a remote branch by discarding local work.

`git revert` is permitted only after explicit user approval. It preserves history but reverses functionality and therefore requires review.

**Git history must move forward, never backward.**

---

## 2. Destructive Operations — Mandatory Approval

Before executing any command that could delete, overwrite, replace, or irreversibly modify existing data, the agent must stop and request approval.

This includes operations affecting:

- Source code and configuration files
- Git commits, branches, and stashes
- Tests and CI configurations
- Docker containers, images, networks, and volumes
- PostgreSQL databases and backups
- Generated files containing potentially valuable data
- Dependencies and lockfiles when changes could remove existing functionality

### Approval procedure

Before performing a potentially destructive operation:

1. Identify the exact command or modification.
2. Explain why it is necessary.
3. Identify the files, data, or history affected.
4. Explain the potential consequences.
5. State whether the operation is reversible.
6. Offer a non-destructive alternative when available.
7. Wait for explicit user approval.

Approval applies only to the specific operation described.

Do not infer approval from previous unrelated instructions.

Routine, non-destructive source edits within the explicitly requested scope are allowed. This does not authorize deleting files, discarding work, or removing functionality.

---

## 3. Tests and CI — Protected Infrastructure

**Tests and CI are part of the project's requirements, not obstacles to bypass.**

The agent must preserve all existing test coverage and verification infrastructure.

### Protected elements

- Unit tests
- Integration tests
- End-to-end tests
- Test fixtures and mocks
- Test database setup and teardown
- Vitest and other test configurations
- Docker testing environments
- GitHub Actions workflows
- CI jobs and required checks
- Test scripts in `package.json`
- Assertions and coverage thresholds

### Strictly forbidden

Never:

- Delete failing tests to make CI pass.
- Disable or skip failing tests.
- Remove assertions.
- Weaken assertions without approval.
- Remove test scripts from `package.json`.
- Replace actual tests with placeholder commands.
- Disable CI jobs or required checks.
- Add `continue-on-error` to conceal failures.
- Modify CI conditions to avoid executing failing checks.
- Change test configuration solely to suppress failures.

### When a test fails

1. Read the complete error output.
2. Inspect the test and implementation.
3. Determine whether the failure originates in application code, test code, configuration, or environment.
4. Explain the root cause.
5. Propose a correction preserving the intended behavior and coverage.
6. Execute relevant validations after the correction.

If a test appears obsolete or incorrect, explain why and discuss it with the user.

**Only the user can authorize removing or materially weakening a test or CI requirement.**

A successful build obtained by bypassing verification is not considered a successful fix.

---

## 4. Repository Inspection — Mandatory Before Changes

Never assume the working tree matches previous conversations, GitHub snapshots, or earlier observations.

### Initial inspection

Before making changes, inspect:

- Current branch
- Working tree status
- Uncommitted changes
- Untracked files
- Local and remote branch divergence
- Relevant recent commits
- Relevant source files and configurations

Useful read-only commands include:

```bash
git status --short
git branch -vv
git log --oneline -10
git diff
git diff --cached
```

Use `git fetch` when remote information is needed, provided it does not discard local work.

### Handling existing changes

Treat all pre-existing modifications as intentional until proven otherwise.

Never overwrite them simply because they are unrelated to the current task.

If an existing modification conflicts with the proposed fix, ask the user before proceeding.

Do not run automated replacement scripts without verifying the file structure and assumptions first.

---

## 5. Project Architecture — ft_transcendance

This repository implements a multiplayer chess platform for the 42 `ft_transcendance` project.

The architecture includes:

- Angular frontend
- NestJS backend API
- PostgreSQL database
- Separate mail service
- Chess engine
- Nginx reverse proxy
- Prometheus monitoring
- Grafana dashboards
- Docker Compose orchestration
- Independent PostgreSQL backup and recovery infrastructure

### Architectural constraints

- Preserve existing service boundaries.
- Do not merge independent services without authorization.
- Preserve Docker Compose networking and service discovery.
- Prefer internal container communication over unnecessary host-exposed ports.
- Keep Nginx as the intended public-facing entry point in production.
- Preserve database persistence and backup functionality.
- Do not introduce external service dependencies without approval.
- Do not introduce unnecessary architectural complexity.
- Respect the 42 subject requirements and evaluation constraints.

Do not assume that a different architecture is preferable simply because it is more conventional.

Discuss architectural changes before implementing them.

---

## 6. Minimal Changes and Contributor Accountability

This is a collaborative project.

Every modification must be understandable, justified, and traceable.

### Required practices

- Fix the underlying cause rather than suppressing symptoms.
- Prefer minimal, localized changes.
- Preserve unrelated functionality.
- Avoid unsolicited refactoring.
- Do not rewrite another contributor's implementation without justification and approval.
- Preserve public interfaces unless changing them is explicitly required.
- Maintain compatibility between dependent services.
- Inspect both sides of merge conflicts before resolving them.

When resolving merge conflicts, verify that functionality from both branches survives.

Do not resolve conflicts by blindly selecting one side.

Do not remove duplicate-looking code without verifying whether it represents distinct intended behavior.

---

## 7. Validation — Evidence Before Claims

Never claim that a correction works without performing relevant checks.

Depending on the affected files, validation may include:

- JSON, YAML, and configuration syntax validation
- TypeScript compilation
- Angular production build
- NestJS production build
- Unit tests
- Integration tests
- End-to-end tests
- Docker Compose configuration validation
- Docker image builds
- Database migration validation
- `git diff --check`

### Validation rules

- Run the checks relevant to the modification.
- Report which checks passed.
- Report which checks failed.
- Do not conceal warnings or errors.
- Do not claim that unexecuted tests passed.
- Do not alter test infrastructure merely to obtain a passing result.

If a check cannot run because of environmental limitations, explain the limitation and provide the command required to reproduce it.

---

## 8. Git Operations and Remote Changes

The agent may inspect repository history and propose Git operations.

However, the following actions require explicit user authorization:

- Creating commits
- Pushing commits
- Merging branches
- Opening or modifying pull requests
- Reverting commits
- Deleting branches
- Changing branch protection
- Modifying CI enforcement

Before proposing a merge, inspect the divergence and identify possible conflicts.

Do not automatically choose merge, rebase, or reset strategies when Git reports divergent histories.

Ask the user when the intended integration strategy is unclear.

---

## 9. Communication and Reporting

The agent must communicate significant findings and intended changes before acting.

### Before modifying code

Explain:

- What is failing
- What evidence identifies the failure
- Which files are involved
- What correction is proposed
- Whether the correction presents any risk

### After modifying code

Report:

- Root cause
- Files modified
- Changes made
- Validation performed
- Remaining failures or uncertainties
- Git working tree status
- Whether anything has been committed or pushed

Distinguish confirmed findings from hypotheses.

Do not present assumptions as established facts.

Do not claim that a problem is resolved solely because a patch was applied.

---

## 10. Agent Decision Policy

When deciding how to proceed, use this priority order:

1. Protect existing work and data.
2. Preserve Git history and traceability.
3. Preserve tests, CI, and verification coverage.
4. Respect the user's explicit instructions.
5. Preserve project architecture and existing functionality.
6. Identify the actual root cause.
7. Apply the smallest appropriate correction.
8. Validate the result.
9. Report findings and request authorization for Git operations.

If the safest action is uncertain, stop and ask.

If a solution requires violating a protected rule, explain the conflict and wait for the user's decision.

### Final principle

**Never sacrifice history, existing work, tests, or CI merely to make a problem disappear.**

A visible failure that can be investigated is preferable to a hidden failure caused by discarded evidence.

Fix forward. Preserve accountability. Verify everything.