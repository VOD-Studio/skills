# GitHub Actions Implementation Patterns & DAG Display

This file provides concrete **GitHub Actions** skeletons (also largely reusable on Forgejo/Gitea Actions). For **GitLab CI**, **Gitee Go**, **Forgejo/Gitea caveats**, and **other CI platforms**, see [PLATFORMS.md](PLATFORMS.md).

In real workflows, always **pin every third-party Action to a 40-char commit SHA with a version comment** (`uses: actions/checkout@<40-char-sha> # v7.0.1`), set top-level `permissions: contents: read`, and set `timeout-minutes` on every job.

## 1. Summary Gate (`CI OK`) & Hierarchical Domain Gates

Branch protection requires only the single top-level gate job.

```yaml
  # Tier 1 / Tier 2: direct summary gate
  ci-ok:
    name: CI OK
    if: always()
    needs: [changes, lint, test, build]
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Check required jobs
        env:
          NEEDS: ${{ toJSON(needs) }}
        run: |
          echo "$NEEDS" | jq -r 'to_entries[] | "- **\(.key)**: `\(.value.result)`"' >> "$GITHUB_STEP_SUMMARY"
          # Only intentionally conditional jobs may be skipped; all others must succeed
          echo "$NEEDS" | jq -e '
            .changes.result == "success"
            and .lint.result == "success"
            and .test.result == "success"
            and (.build.result == "success" or .build.result == "skipped")
          ' >/dev/null
```

For **Tier 3** repos (`> 6` leaf jobs or multiple dynamic matrices), aggregate each domain (`frontend-gate`, `backend-gate`) with the same `if: always()` + `jq` pattern, then point `ci-gate` (`needs: [changes, frontend-gate, backend-gate, images]`) as the single required status check.

## 2. Job-Level Change Detection (`Detect Changes`, S7-Safe)

Never use workflow-level `on.pull_request.paths` on a required-check workflow.

```yaml
  changes:
    name: Detect Changes
    runs-on: ubuntu-latest
    timeout-minutes: 5
    outputs:
      backend: ${{ steps.diff.outputs.backend }}
      frontend: ${{ steps.diff.outputs.frontend }}
    steps:
      - if: github.event_name == 'pull_request'
        uses: actions/checkout@<sha> # v7.0.1
        with: { fetch-depth: 0, persist-credentials: false }
      - id: diff
        env:
          EVENT: ${{ github.event_name }}
          BASE: ${{ github.event.pull_request.base.sha }}
          HEAD: ${{ github.event.pull_request.head.sha }}
        run: |
          # Non-PR events (push to main, merge_group, workflow_dispatch) run everything
          if [ "$EVENT" != "pull_request" ]; then
            echo "backend=true" >> "$GITHUB_OUTPUT"
            echo "frontend=true" >> "$GITHUB_OUTPUT"
            exit 0
          fi
          files=$(git diff --name-only "$BASE...$HEAD")
          echo "$files" | grep -qE '^(api/|go\.mod|\.github/)' && b=true || b=false
          echo "$files" | grep -qE '^(web/|package\.json|\.github/)' && f=true || f=false
          echo "backend=$b" >> "$GITHUB_OUTPUT"
          echo "frontend=$f" >> "$GITHUB_OUTPUT"
```

## 3. Dynamic Test Planner, Empty-Matrix Guard & Timing Loop (Tier 3)

```yaml
  plan-web-tests:
    name: Plan Web tests
    needs: [changes]
    if: needs.changes.outputs.frontend == 'true'
    runs-on: ubuntu-latest
    timeout-minutes: 10
    outputs:
      has_unit: ${{ steps.plan.outputs.has_unit }}
      unit_matrix: ${{ steps.plan.outputs.unit_matrix }}
    steps:
      - uses: actions/checkout@<sha> # v7.0.1
        with: { fetch-depth: 0, persist-credentials: false }
      # Restore cached historical timings, slice changed tests, LPT-pack into shards
      - id: plan
        run: node scripts/ci/plan-tests.mjs >> "$GITHUB_OUTPUT"

  web-unit:
    name: web-unit (${{ matrix.shard }})
    needs: [plan-web-tests]
    if: needs.plan-web-tests.outputs.has_unit == 'true'   # Prevents empty-matrix crash
    strategy:
      fail-fast: false
      matrix:
        shard: ${{ fromJSON(needs.plan-web-tests.outputs.unit_matrix) }}
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - run: echo "Run shard ${{ matrix.shard }} and upload timing artifact"

  record-timings:
    name: Record test timings
    needs: [web-unit]
    if: always() && github.ref == 'refs/heads/main' && needs.web-unit.result == 'success'
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - run: echo "Merge timing artifacts and refresh cache for future LPT planning"
```

## 4. Dynamic Runner Selection with Fork Isolation (`Pick runner`)

```yaml
  pick-runner:
    name: Pick runner
    runs-on: ubuntu-latest
    timeout-minutes: 5
    outputs:
      runner: ${{ steps.pick.outputs.runner }}
    steps:
      - id: pick
        env:
          EVENT: ${{ github.event_name }}
          HEAD_REPO: ${{ github.event.pull_request.head.repo.full_name }}
          BASE_REPO: ${{ github.repository }}
        run: |
          if [ "$EVENT" = "pull_request" ] && [ "$HEAD_REPO" != "$BASE_REPO" ]; then
            echo 'runner=["ubuntu-latest"]' >> "$GITHUB_OUTPUT"
            echo "Runner: ubuntu-latest (fork PR isolation)" >> "$GITHUB_STEP_SUMMARY"
            exit 0
          fi
          # Probe self-hosted availability (or fall back to ubuntu-latest on timeout/offline)
          echo 'runner=["self-hosted","linux","x64"]' >> "$GITHUB_OUTPUT"
```

Downstream jobs consume `runs-on: ${{ fromJSON(needs.pick-runner.outputs.runner) }}`.

## 5. Concurrency & Merge Queue

```yaml
# CI: cancel superseded PR runs; never cancel main or merge_group
concurrency:
  group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

# Release: group per version/ref, never cancel (S8, S13)
concurrency:
  group: release-${{ inputs.tag || github.ref }}
  cancel-in-progress: false
```

When enabling GitHub Merge Queue, add `merge_group:` under `on:` in the CI workflow and ensure `Detect Changes` treats `merge_group` as a full run.

## 6. Single-Source Tooling & Composite Actions

- Language version: read from `.nvmrc` (`node-version-file: .nvmrc`), `go.mod` (`go-version-file: go.mod`), or `pyproject.toml`.
- Tool versions & build commands: define once in `Makefile` / `.tool-versions` / `mise.toml`; expose `make -s ci-env >> "$GITHUB_ENV"` so local and CI never drift.
- Repeated setup across `>= 3` jobs: extract `.github/actions/setup/action.yml` (composite action). Repeated full jobs across workflows: extract `.github/workflows/_reusable-*.yml` (`on: workflow_call`).

## 7. Release Please: Pre-Major SemVer + Bot PR CI Dispatch (S11)

`release-please-config.json` (for brand-new `0.x` repos, **always set `"initial-version": "0.1.0"`**—otherwise `release-please` defaults to `1.0.0` on the very first release; add `"draft": true` + `"force-tag-creation": true` when uploading/verifying build artifacts):

```json
{
  "release-type": "simple",
  "initial-version": "0.1.0",
  "versioning": "default",
  "bump-minor-pre-major": true,
  "bump-patch-for-minor-pre-major": true,
  "include-component-in-tag": false,
  "include-v-in-tag": true,
  "packages": { ".": {} }
}
```

Dispatch CI on bot-created/updated release PRs (requires job `permissions: { contents: write, pull-requests: write, actions: write }` and `on: workflow_dispatch` in `ci.yml`):

```yaml
      - id: release
        uses: googleapis/release-please-action@<sha> # v5.0.2
      - if: steps.release.outputs.prs_created == 'true'
        env:
          GH_TOKEN: ${{ github.token }}
          PR_JSON: ${{ steps.release.outputs.pr }}
        run: |
          branch="$(jq -r '.headBranchName // empty' <<<"$PR_JSON")"
          if [ -n "$branch" ]; then
            gh workflow run ci.yml --ref "$branch" -R "$GITHUB_REPOSITORY"
          fi
```

## 8. Tag-Based Release (Draft → Verify → Publish) & Local Registry Dry-Run

For repos shipping binaries or container images:

```yaml
on:
  workflow_call: { inputs: { tag: { type: string, required: true } } }
  workflow_dispatch: { inputs: { tag: { type: string, required: true } } }
jobs:
  release:
    environment: release
    timeout-minutes: 30
    permissions: { contents: write, packages: write, id-token: write }
    steps:
      - uses: actions/checkout@<sha> # v7.0.1
        with: { ref: "refs/tags/${{ inputs.tag }}", fetch-depth: 0, persist-credentials: false }
      - name: Refuse to overwrite published release
        env: { GH_TOKEN: "${{ github.token }}", TAG: "${{ inputs.tag }}" }
        run: |
          git merge-base --is-ancestor "$TAG" origin/main
          for i in 1 2 3 4 5; do d=$(gh release view "$TAG" --json isDraft --jq .isDraft) && break; sleep 3; done
          [ "$d" = "true" ]
      # Build, sign by digest, upload (same command as PR dry-run), download & verify, smoke-test
      - run: gh release edit "$TAG" --draft=false --latest
        env: { GH_TOKEN: "${{ github.token }}", TAG: "${{ inputs.tag }}" }
```

For multi-arch image PR dry-runs (`S9`), attach a `registry:2` service container on port `5000` with Buildx `driver-opts: network=host`, push to `localhost:5000/<name>`, and verify multi-arch manifests by digest.

## 9. Deduplicated Auto-Issue for Scheduled Failures (S16)

```yaml
      - if: failure() && github.event_name == 'schedule'
        env: { GH_TOKEN: "${{ github.token }}" }
        run: |
          title="Scheduled workflow failed: ${GITHUB_WORKFLOW}"
          gh issue list --state open --search "in:title \"$title\"" --json number --jq '.[0].number' | grep -q . ||
            gh issue create --title "$title" --body "${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
```

*(Requires job-level `permissions: issues: write`.)*

## Final Workflow DAG Display

Always render the resulting pipeline topology left-to-right (mirroring GitHub Actions' / GitLab's DAG graph view) in both Step 3 proposals (**Before → After** for existing repos) and Step 5 deliveries. Include pipeline filename, triggers, parallel jobs, conditional skips, dynamic matrices/child pipelines, and gate(s). Provide Mermaid `flowchart LR` (and/or compact ASCII when the user is in a plain-text terminal):

```mermaid
flowchart LR
  subgraph ci["ci.yml (on: pull_request, push: main)"]
    pick["Pick runner"] --> changes["Detect Changes"]
    changes --> plan["Plan Web tests (cond)"]
    changes --> bimg["Backend image (cond)"]
    changes --> be["Backend lint / build / tests"]
    changes --> fe["Web lint / typecheck / build"]
    plan --> m1["Matrix: web-unit (N)"]
    plan --> m2["Matrix: web-package (N)"]
    m1 --> fe_gate["Frontend Gate"]
    m2 --> fe_gate
    fe --> fe_gate
    be --> be_gate["Backend Gate"]
    fe_gate --> gate["CI Gate"]
    be_gate --> gate
    bimg --> gate
    gate --> evidence["Release evidence"]
    evidence --> notify["Notify CI failure"]
  end
```

Compact ASCII fallback for terminal-only views:

```text
validate.yml [on: pull_request, push: main, workflow_dispatch]
  Validate Skills (Node .nvmrc) ──▶ CI OK [required]
```
