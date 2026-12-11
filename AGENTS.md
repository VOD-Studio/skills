# AGENTS.md — VOD-Studio Skills Authoring Guide

This repository hosts reusable Agent Skills following the [Agent Skills open specification](https://agentskills.io).

## Directory Layout

- Every installable skill lives under `skills/<skill-name>/SKILL.md`.
- Keep templates, tooling, and non-skill documentation outside `skills/` so skill installers (`npx skills add VOD-Studio/skills`) only discover real skills.

## Skill Spec Rules

1. **Naming**:
   - Directory name and frontmatter `name` MUST match exactly.
   - Use lowercase `kebab-case` (`^[a-z0-9]+(-[a-z0-9]+)*$`), max 64 characters.
2. **Frontmatter**:
   - Every `SKILL.md` must begin with YAML frontmatter containing at least `name` and `description`.
   - `description` must be non-empty, `<= 1024` characters, and clearly state **what** the skill does and **when** an agent should trigger it.
3. **Progressive Disclosure**:
   - Keep `SKILL.md` crisp and actionable (ideally under 500 lines).
   - Move bulky reference tables, schemas, or examples into `references/`.
   - Place deterministic helper code in `scripts/` and static templates in `assets/`.
4. **Validation**:
   - Run `node scripts/validate-skills.mjs` before committing any skill change.
   - Update the **Available Skills** table in `README.md` whenever skills are added, renamed, or removed.

## Quick Commands

```bash
# Scaffold a new skill
./scripts/new-skill.sh <skill-name> [--with-dirs]

# Validate all skills
node scripts/validate-skills.mjs
```
