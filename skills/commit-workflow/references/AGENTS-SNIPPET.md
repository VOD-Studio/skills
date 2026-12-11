# Concise `AGENTS.md` Commit Workflow Snippet

Paste this snippet into a target repository's `AGENTS.md` and replace `<...>` placeholders with the repository's real conventions. Keep it around 25–35 lines so it stays always-on in every session; leave detailed splitting checklists and examples to the `commit-workflow` skill.

```markdown
## Commit Workflow

Commit completed changes locally by default; do not push unless asked. Read-only analysis, Q&A, or reviews must not create branches or empty commits.

### Cadence & Verification

1. **Set boundaries before editing**: Order dependent changes provider-first per the table below and choose a minimal check proving the commit works on its own.
2. **Commit once verified**: When a change is independently revertible with required tests and synced docs ready, commit locally. Do not commit half-finished work.
3. **Verify by risk**: Pure docs need content/link/spec checks; behavioral/API changes need minimal risk-covering checks; reuse prior results when inputs are unchanged; run shared full builds/E2E once after integration or in CI. Pending CI checks do not count as passed.
4. **Stage precisely**: Stage only paths/hunks for the current commit, preserving unrelated edits. Clean up unshared WIP commits before handoff; never rewrite shared history without approval.

### Atomicity & Ownership Boundaries

One commit solves one problem together with its required tests, generated artifacts, and synced docs. Every commit and its ancestors must build, pass checks, and revert cleanly in reverse order.

| Boundary | Commit Rule |
| :--- | :--- |
| `<Provider package / API>` vs `<Consumer app>` | Commit separately, provider first. |
| `<Shared / core layer>` vs `<Feature module>` | Commit verifiable shared changes first, then feature integration. |
| Single feature behavior vs drive-by fixes/formatting/rules | Keep one behavior's code, tests, and docs together; split unrelated edits. |

For migrations, add the complete new implementation while keeping old call paths first, then switch all callers and remove legacy code in the follow-up commit. Ask the user before landing unsplittable breaking changes.

### Commit Messages

Use `<English / Chinese>` Conventional Commits: `<type>(<scope>): <subject>`. Pick the narrowest scope, keep subjects concise and imperative (no piling unrelated items), and list factual changes in bullet points when helpful. Use `docs` / `ci` / `chore` for non-releasing changes.
```
