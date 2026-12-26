# VOD-Studio Skills

Collection of reusable [Agent Skills](https://agentskills.io) maintained by **VOD-Studio**, compatible with `npx skills`, Claude Code, Codex, Antigravity, Cursor, and other Agent Skills-compatible coding agents.

## Installation

Install all skills from this repository:

```bash
npx skills add VOD-Studio/skills
```

Install a specific skill:

```bash
npx skills add VOD-Studio/skills --skill <skill-name>
```

List available skills before installing:

```bash
npx skills add VOD-Studio/skills --list
```

## Available Skills

| Skill | Description |
| :--- | :--- |
| [`cicd-design`](./skills/cicd-design/SKILL.md) | Design, debug, audit, optimize, or refactor CI/CD across GitHub Actions, GitLab CI, Gitee Go, Forgejo/Gitea, and other engines. Diagnose failed checks, release issues, and deployment drift without a routine questionnaire. |
| [`commit-workflow`](./skills/commit-workflow/SKILL.md) | Git commit workflow, atomic commit splitting, Conventional Commits authoring, WIP cleanup, and repository `AGENTS.md` setup. |

## Repository Structure

```text
.
├── AGENTS.md                   # Authoring rules for AI agents
├── skills/                     # Installable skills (one directory per skill)
│   └── <skill-name>/
│       ├── SKILL.md            # Required: YAML frontmatter + instructions
│       ├── references/         # Optional: detailed docs loaded on demand
│       ├── scripts/            # Optional: executable helper scripts
│       └── assets/             # Optional: templates, schemas, static files
├── templates/
│   └── SKILL.md.tmpl           # Starter template for new skills
├── scripts/
│   ├── new-skill.sh            # Scaffold a new skill directory
│   └── validate-skills.mjs     # Validate all skills against the spec
└── .github/workflows/
    └── validate.yml            # CI validation on push and PR
```

## Creating a New Skill

1. Scaffold a new skill directory:

   ```bash
   ./scripts/new-skill.sh my-skill-name
   # Or include references/, scripts/, assets/ subdirectories:
   ./scripts/new-skill.sh my-skill-name --with-dirs
   ```

2. Edit `skills/my-skill-name/SKILL.md` with clear trigger conditions in `description` and actionable instructions in the body.
3. Update the **Available Skills** table in this `README.md`.
4. Validate locally before committing:

   ```bash
   node scripts/validate-skills.mjs
   ```

## License

[MIT](./LICENSE) © 2026 VOD-Studio
