import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import test from "node:test";

const validator = new URL("../scripts/validate-skills.mjs", import.meta.url);

function runValidator(t, files, skillBody = "# Example skill\n") {
  const root = mkdtempSync(path.join(tmpdir(), "validate-skills-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const script = path.join(root, "scripts", "validate-skills.mjs");
  mkdirSync(path.dirname(script));
  copyFileSync(validator, script);

  const skillDir = path.join(root, "skills", "example");
  const fixture = {
    "SKILL.md": `---\nname: example\ndescription: Validate an example skill.\n---\n${skillBody}`,
    ...files,
  };
  for (const [file, content] of Object.entries(fixture)) {
    const target = path.join(skillDir, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }

  const result = spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8" });
  assert.ifError(result.error);
  return result;
}

test("resolves nested reference links relative to the referring document", (t) => {
  const result = runValidator(t, {
    "assets/ci.yml": "jobs: {}\n",
    "references/platforms/github.md":
      "[Template](../../assets/ci.yml)\n[Release](../workflows/guides/release.md?view=raw#steps)\n",
    "references/workflows/guides/release.md": "[Template](../../../assets/ci.yml)\n",
  }, "[GitHub](references/platforms/github.md)\n");

  assert.equal(result.status, 0, result.stderr);
});

test("reports the nested source path and target of a broken link", (t) => {
  const result = runValidator(t, {
    "references/topics/gates/summary.md": "[Missing](../../workflows/missing.md#checks)\n",
  });

  assert.equal(result.status, 1, result.stderr);
  assert.ok(
    result.stderr.includes(
      "skills/example/references/topics/gates/summary.md: Broken relative link: '../../workflows/missing.md#checks'",
    ),
    result.stderr,
  );
});

test("ignores fenced examples, external and fragment-only links, and non-Markdown sources", (t) => {
  const result = runValidator(t, {
    "references/topics/guide.md": [
      "```markdown",
      "[Example](missing.md)",
      "```",
      "[External](https://example.com/missing.md)",
      "[Fragment](#missing-heading)",
    ].join("\n"),
    "references/topics/example.txt": "[Example](missing.md)\n",
  });

  assert.equal(result.status, 0, result.stderr);
});

test("validates a skill without a references directory", (t) => {
  const result = runValidator(t, {
    "assets/ci.yml": "jobs: {}\n",
  }, "[Template](assets/ci.yml)\n");

  assert.equal(result.status, 0, result.stderr);
});
