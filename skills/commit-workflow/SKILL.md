---
name: commit-workflow
description: Git commit workflow, atomic commit splitting, Conventional Commits authoring, WIP history cleanup, and repository commit convention setup. Use when committing changes, splitting a large diff into dependency-ordered atomic commits, writing commit messages, cleaning up unshared WIP commits, auditing commit boundaries, or adding commit rules to AGENTS.md or CONTRIBUTING.md.
---

# Commit Workflow

Follow a 5-step loop: **Read Repo Rules → Set Boundaries & Order → Verify by Risk → Stage & Commit Locally → Clean Up & Report**.

This skill provides a cross-repository baseline for atomic commits. Whenever the target repository's `AGENTS.md` or `CONTRIBUTING.md` specifies stricter or repository-specific rules (language, module boundaries, release triggers), **the target repository takes precedence**.

## 1. Read Repository Rules & Capture Missing Preferences

Inspect existing constraints read-only before staging or committing:

```bash
ls AGENTS.md CONTRIBUTING.md .gitmessage release-please-config.json .releaserc* 2>/dev/null
git log -n 10 --oneline
git status --short
```

Confirm four facts:
- **Commit language & format**: English vs Chinese (or other) Conventional Commits, plus any commitlint or pre-commit hooks.
- **Release coupling**: Whether `release-please`, `semantic-release`, or similar tools bump versions from commit types.
- **Module ownership boundaries**: Repository-specific split tables (e.g. backend vs frontend, shared package vs app consumer).
- **Branch & push policy**: Default to local commits without pushing; confirm target branch and history-rewrite constraints.

**First-time preference capture & persistence**:
- If key preferences—especially **commit message language** or **local-only vs push behavior**—are already defined in repo docs or clearly consistent in `git log`, follow them without asking.
- If the repository has no documented rule and either no history or mixed languages, **ask the user once** (using `ask_question` if available, or concise options with a recommendation first).
- **Persist the choice immediately** so future sessions do not re-ask:
  - **Owned / long-lived repositories (recommended)**: With user consent, write the rule into the repository's `AGENTS.md` commit section so every session and collaborator shares it.
  - **External / read-only-policy repositories**: Save it in user-level agent memory/rules as a personal fallback (used only when a repo has no rule and no clear history).

## 2. Set Commit Boundaries & Dependency Order

- **Plan before editing**: A single issue or feature may span multiple commits. Order commits by dependency (**provider before consumer**) and pick a minimal check proving each commit works on its own.
- **Triage an existing dirty tree**: Inspect `git status --short` and `git diff --stat`, then group changes by **problem solved**, not mechanically by directory or technical layer.
- See [BOUNDARIES.md](references/BOUNDARIES.md) for atomicity criteria, generic ownership split tables, two-step migration ordering, and dirty-tree splitting checklists.

## 3. Verify by Risk (Not by Commit Count)

| Change Kind | Verification Scope |
| :--- | :--- |
| Pure docs, comments, or workflow rules | Verify factual accuracy, relative links, and doc/spec validators |
| Behavioral, API, or config changes | Run the minimal check covering the risk (targeted unit tests, lint, typecheck, or dry-run) |
| Shared full build / integration / E2E across commits | Run once after dependencies connect or in CI; do not repeat full suites on every commit |

Rules:
- Reuse prior verification results when relevant inputs and environment have not changed, and state that explicitly on delivery.
- If re-splitting alters dependencies between commits, re-verify any intermediate state not covered by the final tree—never let the final green state vouch for an untested intermediate commit.
- Never commit half-baked work when required implementation or checks are still failing.

## 4. Stage Precisely & Commit Locally

1. **Stage only owned hunks**: Stage exact file paths or hunks (`git add <path>` / `git add -p`). Preserve unrelated user or parallel-task modifications—avoid blanket `git add -A`.
2. **Commit as soon as a unit passes**: Once a change is independently revertible with its required tests and synced docs ready, commit locally. Mark the unit done only after obtaining the commit hash.
3. **Write crisp commit messages**: Use Conventional Commits `<type>(<scope>): <subject>` following [COMMIT-MESSAGE.md](references/COMMIT-MESSAGE.md).
4. **Do not push by default**: Keep commits local unless the user explicitly asks to push. Read-only analysis, Q&A, or code review must not create branches or empty commits.

## 5. Clean Up & Report Delivery

- **WIP cleanup**: Tidy unshared, unpushed WIP commits created during the current task before handoff. Never rewrite already-pushed/shared or someone else's history without explicit approval.
- **Parallel sub-tasks**: Designate a single committer to verify and commit completed slices immediately; independent providers commit without waiting for unrelated tasks, leaving cross-layer integration for consumer hookup.
- **Delivery ledger**: Report:
  1. Commit list (short hash + subject);
  2. Which checks actually ran vs reused prior results;
  3. Which checks remain pending in CI (**pending CI checks do not count as passed**).

## Invariants

Notify the user before breaking any of these:
- **Revertible in reverse dependency order**: Every commit plus its ancestors must build and pass checks.
- **Cohesive behavior, separated side fixes**: Keep implementation, required tests, generated artifacts, and synced docs for one behavior in the same commit; split unrelated fixes, formatting sweeps, or process rules separately.
- **Non-releasing types for docs & CI**: Use `docs`, `ci`, or `chore` for documentation, process rules, or CI-only tweaks so automated release tools do not cut spurious versions.
- **Ask before unsplittable breaking changes**: If a migration cannot follow the two-step expand-and-contract path, list affected symbols, callers, and breaking steps for the user before committing.

## Bootstrapping a Repository's `AGENTS.md`

A skill runs on demand and cannot replace an always-on `AGENTS.md`. When establishing commit rules for a repository, start from [AGENTS-SNIPPET.md](references/AGENTS-SNIPPET.md), fill in that repository's real module boundaries, commit language, and release constraints, and write it into `AGENTS.md`.
