#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const SKILLS_DIR = path.join(ROOT_DIR, "skills");

const NAME_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 1024;
const RECOMMENDED_MAX_LINES = 500;

/**
 * Parse simple YAML frontmatter (supports scalar values, quoted strings,
 * and block scalars | / >).
 */
function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }

  const yamlText = match[1];
  const body = raw.slice(match[0].length);
  const fields = {};
  const lines = yamlText.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith("#")) {
      continue;
    }

    const keyMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!keyMatch) {
      continue;
    }

    const [, key, rawValue] = keyMatch;
    const trimmed = rawValue.trim();

    if (/^[|>][+-]?$/.test(trimmed)) {
      const blockLines = [];
      while (i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        if (nextLine.trim() === "") {
          blockLines.push("");
          i += 1;
        } else if (/^[ \t]+/.test(nextLine)) {
          blockLines.push(nextLine.replace(/^[ \t]+/, ""));
          i += 1;
        } else {
          break;
        }
      }
      const joiner = trimmed.startsWith(">") ? " " : "\n";
      fields[key] = blockLines.join(joiner).trim();
    } else if (
      (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
    ) {
      fields[key] = trimmed.slice(1, -1);
    } else {
      fields[key] = trimmed;
    }
  }

  return { fields, body };
}

function validateRelativeLinks(sourceFile, body, errors) {
  const sourceDir = path.dirname(sourceFile);
  // Strip fenced code blocks before scanning links
  const withoutCode = body.replace(/```[\s\S]*?```/g, "");
  const linkRegex = /\[[^\]]*\]\(([^)]+)\)/g;

  for (const match of withoutCode.matchAll(linkRegex)) {
    const rawTarget = match[1].trim().split(/\s+/)[0];
    if (
      !rawTarget ||
      rawTarget.startsWith("#") ||
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawTarget)
    ) {
      continue;
    }

    const targetPath = rawTarget.split("#")[0].split("?")[0];
    if (!targetPath) {
      continue;
    }

    const resolved = path.resolve(sourceDir, targetPath);
    if (!fs.existsSync(resolved)) {
      const sourcePath = path.relative(ROOT_DIR, sourceFile).split(path.sep).join("/");
      errors.push(`${sourcePath}: Broken relative link: '${rawTarget}'`);
    }
  }
}

function validateReferenceLinks(dir, errors) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      validateReferenceLinks(file, errors);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      validateRelativeLinks(file, fs.readFileSync(file, "utf8"), errors);
    }
  }
}

function main() {
  if (!fs.existsSync(SKILLS_DIR)) {
    console.error(`Error: Missing skills directory at ${SKILLS_DIR}`);
    process.exit(1);
  }

  const entries = fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."));

  const errors = [];
  const warnings = [];
  const seenNames = new Set();

  const skillDirs = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      errors.push(`skills/${entry.name}: Unexpected non-directory entry inside skills/`);
      continue;
    }
    skillDirs.push(entry.name);
  }

  if (skillDirs.length === 0 && errors.length === 0) {
    console.log("No skills found in skills/ yet — validation passed.");
    process.exit(0);
  }

  for (const dirName of skillDirs.sort()) {
    const skillDir = path.join(SKILLS_DIR, dirName);
    const skillFile = path.join(skillDir, "SKILL.md");

    if (!NAME_REGEX.test(dirName) || dirName.length > MAX_NAME_LENGTH) {
      errors.push(
        `skills/${dirName}: Directory name must be lowercase kebab-case and <= ${MAX_NAME_LENGTH} chars`
      );
    }

    const referencesDir = path.join(skillDir, "references");
    if (fs.statSync(referencesDir, { throwIfNoEntry: false })?.isDirectory()) {
      validateReferenceLinks(referencesDir, errors);
    }

    if (!fs.existsSync(skillFile)) {
      errors.push(`skills/${dirName}: Missing required SKILL.md`);
      continue;
    }

    const content = fs.readFileSync(skillFile, "utf8");
    const lineCount = content.split(/\r?\n/).length;
    if (lineCount > RECOMMENDED_MAX_LINES) {
      warnings.push(
        `skills/${dirName}/SKILL.md: ${lineCount} lines (recommended <= ${RECOMMENDED_MAX_LINES}; consider moving detail to references/)`
      );
    }

    const parsed = parseFrontmatter(content);
    if (!parsed) {
      errors.push(`skills/${dirName}/SKILL.md: Missing or malformed YAML frontmatter`);
      continue;
    }

    const { fields, body } = parsed;

    if (!fields.name) {
      errors.push(`skills/${dirName}/SKILL.md: Frontmatter missing required 'name' field`);
    } else {
      if (!NAME_REGEX.test(fields.name) || fields.name.length > MAX_NAME_LENGTH) {
        errors.push(
          `skills/${dirName}/SKILL.md: Frontmatter 'name' ('${fields.name}') must be lowercase kebab-case and <= ${MAX_NAME_LENGTH} chars`
        );
      }
      if (fields.name !== dirName) {
        errors.push(
          `skills/${dirName}/SKILL.md: Frontmatter 'name' ('${fields.name}') must match directory name ('${dirName}')`
        );
      }
      if (seenNames.has(fields.name)) {
        errors.push(`skills/${dirName}/SKILL.md: Duplicate skill name '${fields.name}'`);
      }
      seenNames.add(fields.name);
    }

    if (!fields.description) {
      errors.push(`skills/${dirName}/SKILL.md: Frontmatter missing required 'description' field`);
    } else if (fields.description.length > MAX_DESCRIPTION_LENGTH) {
      errors.push(
        `skills/${dirName}/SKILL.md: Frontmatter 'description' is ${fields.description.length} chars (max ${MAX_DESCRIPTION_LENGTH})`
      );
    }

    if (!body.trim()) {
      errors.push(`skills/${dirName}/SKILL.md: Markdown instruction body cannot be empty`);
    }

    validateRelativeLinks(skillFile, body, errors);
  }

  for (const warning of warnings) {
    console.warn(`WARN  ${warning}`);
  }

  if (errors.length > 0) {
    for (const error of errors) {
      console.error(`ERROR ${error}`);
    }
    console.error(`\nValidation failed with ${errors.length} error(s).`);
    process.exit(1);
  }

  console.log(`Validated ${skillDirs.length} skill(s) successfully.`);
}

main();
