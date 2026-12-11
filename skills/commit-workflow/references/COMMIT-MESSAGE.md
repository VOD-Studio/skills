# Commit Messages & Branch Naming

## Conventional Commits Format

```text
<type>(<scope>): <subject>

- Factual change 1 (optional for trivial commits)
- Factual change 2
```

- **Language** (strict priority; never mix languages inside one repository):
  1. **Explicit repo convention**: Follow `AGENTS.md` / `CONTRIBUTING.md` when specified.
  2. **Consistent git history**: Otherwise inspect `git log -n 10 --oneline` and match the established language.
  3. **Ask once & persist**: For new repos or mixed history, ask the user once (e.g. English vs Chinese) and record the choice in `AGENTS.md` (or user-level defaults if repo docs should not be modified).

- **Type** (controls automated release tools):

| Type | When to Use | Typical Release Impact |
| :--- | :--- | :--- |
| `feat` | New user- or consumer-visible capability | Usually triggers minor (or patch pre-1.0) |
| `fix` | Bug fix | Usually triggers patch |
| `refactor` | Internal restructuring with no external behavior change | No release by default |
| `perf` | Performance improvement | May trigger patch depending on config |
| `docs` | Pure documentation, comments, or process rules (`AGENTS.md`, `README.md`) | No release |
| `test` | Test additions or adjustments only | No release |
| `ci` | CI/CD workflows or check configuration only | No release |
| `build` | Build system, packaging scripts, or tooling deps | No release |
| `chore` | Repository maintenance, scaffolding, scripts | No release |

> In repos using `release-please` or `semantic-release`, **never use `feat` or `fix` for pure docs, process rules, or CI-only tweaks**.

- **Scope**: Use the smallest cohesive unit (module, package, skill, or domain name). Omit parentheses and scope when changes genuinely span unrelated areas.
- **Subject**:
  - Imperative mood, stating what the commit does;
  - Concise (`<= 72` ASCII chars in English, or `<= ~50` CJK chars in Chinese; no trailing period);
  - **Never pile unrelated tasks with `+`, `,`, or conjunctions**—if the subject needs multiple clauses, split the commit first.
- **Body**:
  - Bullet list (`- `) of concrete factual changes (contracts updated, tests added, docs synced);
  - Put extended rationale, alternatives, and design debate in PR descriptions or ADRs, not commit bodies.
- **Breaking changes & release footers**: Add `!` after `type(scope)` and a `BREAKING CHANGE: <detail>` footer when breaking external contracts. Never add `Release-As:` footers unless explicitly requested.

## Good vs Bad Examples

### Good

```text
feat(commit-workflow): add reusable commit workflow skill

- Add SKILL.md and reference guides for atomic boundaries, commit messages, and AGENTS.md setup
- Register commit-workflow in README.md Available Skills table
```

```text
fix(styles): move global scrollbar rules into base layer

- Wrap * scrollbar rules in @layer base so component-level scrollbar-width: none overrides remain effective
```

### Avoid

- `feat: add commit guide, fix README typo + bump deps` → Three unrelated changes; split into three commits.
- `fix: update files` / `chore: wip` → Zero signal in `git log`.
- `feat(docs): update AGENTS.md commit workflow` → Pure docs mislabeled as `feat`, triggering an unwanted release; use `docs(agents): ...`.

## Branch Naming Reference

When the repository has no custom branch convention, prefer:

```text
<type>/<scope>-<short-slug>
```

- `type`: change nature (`feat`, `fix`, `docs`, `refactor`, `chore`);
- `scope`: innermost module (omit when cross-cutting);
- `short-slug`: lowercase kebab-case (e.g. `fix/handler-search-encoding`, `feat/commit-workflow`);
- Keep a feature's PRD/spec and implementation on the same feature branch rather than creating isolated `docs/*-prd` branches; reserve `docs/<topic>` for cross-cutting process docs.
