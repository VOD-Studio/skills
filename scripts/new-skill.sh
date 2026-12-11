#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEMPLATE_FILE="$ROOT_DIR/templates/SKILL.md.tmpl"
SKILLS_DIR="$ROOT_DIR/skills"

usage() {
  echo "Usage: $(basename "$0") <skill-name> [--with-dirs]"
  echo ""
  echo "Arguments:"
  echo "  <skill-name>   Lowercase kebab-case name (e.g. my-skill), max 64 chars"
  echo "  --with-dirs    Also create references/, scripts/, and assets/ subdirectories"
  exit 1
}

if [[ $# -lt 1 || $# -gt 2 ]]; then
  usage
fi

SKILL_NAME="$1"
WITH_DIRS=false

if [[ $# -eq 2 ]]; then
  if [[ "$2" == "--with-dirs" ]]; then
    WITH_DIRS=true
  else
    echo "Error: Unknown option '$2'" >&2
    usage
  fi
fi

if [[ ! "$SKILL_NAME" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || [[ ${#SKILL_NAME} -gt 64 ]]; then
  echo "Error: Skill name must be lowercase kebab-case (a-z, 0-9, single hyphens) and <= 64 chars." >&2
  exit 1
fi

TARGET_DIR="$SKILLS_DIR/$SKILL_NAME"
if [[ -e "$TARGET_DIR" ]]; then
  echo "Error: '$TARGET_DIR' already exists." >&2
  exit 1
fi

if [[ ! -f "$TEMPLATE_FILE" ]]; then
  echo "Error: Template file not found at '$TEMPLATE_FILE'." >&2
  exit 1
fi

mkdir -p "$TARGET_DIR"

if [[ "$WITH_DIRS" == true ]]; then
  mkdir -p "$TARGET_DIR/references" "$TARGET_DIR/scripts" "$TARGET_DIR/assets"
fi

# Convert kebab-case to Title Case
SKILL_TITLE="$(echo "$SKILL_NAME" | awk -F'-' '{
  for (i = 1; i <= NF; i++) {
    $i = toupper(substr($i, 1, 1)) substr($i, 2)
  }
  OFS = " "
  print $0
}')"

sed \
  -e "s|{{SKILL_NAME}}|$SKILL_NAME|g" \
  -e "s|{{SKILL_TITLE}}|$SKILL_TITLE|g" \
  "$TEMPLATE_FILE" > "$TARGET_DIR/SKILL.md"

echo "Created skill at: skills/$SKILL_NAME/SKILL.md"
if [[ "$WITH_DIRS" == true ]]; then
  echo "Created subdirectories: references/, scripts/, assets/"
fi
echo "Next steps:"
echo "  1. Edit skills/$SKILL_NAME/SKILL.md"
echo "  2. Update Available Skills in README.md"
echo "  3. Run: node scripts/validate-skills.mjs"
