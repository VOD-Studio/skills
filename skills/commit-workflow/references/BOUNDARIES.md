# Atomicity Criteria, Ownership Boundaries & Migration Ordering

## Atomicity Criteria

One commit solves one cohesive problem and satisfies all five checks:

1. **Self-contained evidence**: Bundle the behavior's required tests, generated artifacts, and synced docs in the same commit rather than artificially separating implementation from its own tests or docs.
2. **No mechanical layer splitting**: Do not split one small feature into non-verifiable slices like "add model", "add service", and "add handler" when none can be verified independently.
3. **Buildable and revertible in reverse order**: Every commit together with its ancestors builds and passes checks; `git revert` in reverse dependency order leaves the repository valid.
4. **Validated intermediate states**: When splitting a large working tree changes dependencies across commits, verify intermediate states not covered by the final tree (e.g. via `git stash push --keep-index` or a temporary worktree)—do not rely solely on the final tree's green run.
5. **Separate drive-by changes**: Unrelated bug fixes, formatting sweeps, or workflow-doc updates discovered mid-task go into separate commits.

## Generic Ownership Boundary Table

Order cross-boundary commits **provider first, consumer second**. Adapt this table to the target repository's real directories in `AGENTS.md`:

| Boundary | Splitting & Ordering Rule |
| :--- | :--- |
| Backend API / contract vs Frontend consumer | Commit separately, contract/API provider first. |
| Standalone package / UI library vs App consumer | Commit package code, styles, exports, manifest, tests, fixtures, and package docs together; commit app integration separately even with a single consumer. |
| Shared / core / entity layer vs Feature module | Commit independently verifiable shared capability or fix first, then feature adoption. |
| Feature-private behavior | Keep components, hooks, state, and tests for one behavior in one commit; split unrelated fixes, formatting, or process rules. |
| Repo scaffolding / CI / process docs vs Product code | Commit tooling, CI, and process rules separately from product changes. |

## Expand-and-Contract Migration (Two-Step Rule)

When relocating modules, renaming interfaces, or replacing legacy implementations:

1. **Commit 1 (Expand)**: Provide the complete new implementation, exports, and tests at the target location while keeping the legacy call chain intact. Verify the new unit independently and commit.
2. **Commit 2 (Contract)**: Switch all callers to the new implementation and remove the old code, exports, and obsolete tests in the same commit. Verify end-to-end and commit.

**Exception**: If a breaking change cannot be split cleanly across two commits, list the impacted symbols, every caller, and the failing intermediate link for the user before committing so they can choose between a single coordinated commit or a transitional adapter.

## Dirty Working Tree Splitting Checklist

When a working tree already contains mixed uncommitted edits:

1. **Inventory**: Run `git status --short` and `git diff --stat`; assign each file/hunk to a problem group.
2. **Topological sort**: Order groups as `tooling/rules → shared/provider → consumer/feature → drive-by cleanup`.
3. **Precision staging**:
   - Single-purpose files: `git add <path1> <path2>`.
   - Mixed-purpose files: stage specific hunks (`git add -p <path>` or targeted patch/index staging).
4. **Verify the staged snapshot**: Ensure unstaged edits do not mask missing imports or broken links; when uncertain, verify against a clean index snapshot or temporary worktree.
5. **Commit and audit**: Immediately run `git show --stat HEAD` to confirm no stray or missing files before moving to the next group.
