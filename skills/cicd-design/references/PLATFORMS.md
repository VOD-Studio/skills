# Multi-Platform CI/CD Adapter Guide

All architecture principles, complexity tiers, and security/reliability invariants in `cicd-design` are **platform-agnostic**. Use this guide to detect the target platform, run native discovery, map concepts accurately, and implement idiomatic pipelines on **GitHub Actions, GitLab CI, Gitee Go, Forgejo/Gitea Actions, and generic CI engines**.

## 1. Platform Auto-Detection

| Signal (`git remote -v` / repo files) | Platform | Primary Pipeline Files | Validation Tool |
| :--- | :--- | :--- | :--- |
| `github.com` / `.github/workflows/*.yml` | **GitHub Actions** | `.github/workflows/`, `.github/actions/` | `actionlint` |
| `gitlab.com` or self-hosted GitLab / `.gitlab-ci.yml` | **GitLab CI** | `.gitlab-ci.yml`, `.gitlab/ci/*.yml` | `glab ci lint` / `/api/v4/projects/:id/ci/lint` |
| `gitee.com` or Gitee Enterprise / `.workflow/*.yml` or `.gitee/` | **Gitee Go** | `.workflow/*.yml` | YAML syntax + Gitee Go schema / dry-run in UI |
| Forgejo / Gitea / `.forgejo/workflows/` or `.gitea/workflows/` | **Forgejo / Gitea Actions** | `.forgejo/workflows/`, `.gitea/workflows/` | `actionlint` (with runner/feature caveats) |
| `bitbucket.org` / `bitbucket-pipelines.yml` | **Bitbucket Pipelines** | `bitbucket-pipelines.yml` | Bitbucket Pipeline Validator / YAML lint |
| `Jenkinsfile` / `.buildkite/` / `.woodpecker*` | **Jenkins / Buildkite / Woodpecker** | `Jenkinsfile`, `.buildkite/pipeline.yml`, `.woodpecker.yml` | Jenkins Declarative Linter / `buildkite-agent` / `woodpecker-cli lint` |

## 2. Cross-Platform Capability Mapping

| Universal Concept | GitHub Actions | GitLab CI | Gitee Go / Enterprise | Forgejo / Gitea Actions |
| :--- | :--- | :--- | :--- | :--- |
| **Discovery & Timings CLI** | `gh api`, `gh run list`, `gh run view --json jobs` | `glab api`, `glab ci list`, `glab ci get -p <id>` | Gitee OpenAPI (`/api/v5/repos/{owner}/{repo}/...`) or web settings export | Forgejo/Gitea REST API (`/api/v1/repos/...`) or `tea` |
| **Pre-Merge Pipeline** | `on: pull_request` | `workflow:rules` (`$CI_PIPELINE_SOURCE == "merge_request_event"`) | `triggers.pr` (Gitee Go) | `on: pull_request` |
| **Strict Sync / Queue** | Ruleset `strict` / **Merge Queue** (`merge_group`) | Fast-forward or semi-linear merge + **Merge Trains** (merged-results pipelines) | Protected branch: require CI gate + require up-to-date PR before merge | Protected branch required status checks |
| **Cancel Superseded PR/MR Runs** | `concurrency` + `cancel-in-progress` | `interruptible: true` + project `auto_cancel_pending_pipelines: enabled` | Gitee Go concurrency / cancel-previous trigger option | `concurrency` (verify runner/server version) |
| **Job-Level Change Detection** | `Detect Changes` job + `CI OK` gate | `rules:changes` (with `compare_to`) + `needs:` | Stage/step `paths` filter + final gate stage | `Detect Changes` job + `CI OK` gate |
| **Dynamic Test Sharding** | `Plan` job → `strategy.matrix` + empty-matrix guard | `parallel:` (static) or **Dynamic Child Pipeline** (`trigger:include:artifact`) | `strategy.matrix` / parallel jobs inside a stage | `strategy.matrix` + empty-matrix guard |
| **Reuse & Deduplication** | Composite Action (steps) / `workflow_call` (jobs) | `extends:` / `!reference` (steps) / `include:` & **CI/CD Components** (jobs) | Pipeline templates / reusable build containers | Composite Action / `workflow_call` (check server support) |
| **Dynamic Runner & Fork Isolation** | `Pick runner` (`head.repo != repository` → `ubuntu-latest`) | Runner `tags:` + separate untrusted runner pool + fork MR approval gate | Separate public/private runner pools; restrict secrets on fork PRs | Dedicated ephemeral `act_runner` for public PRs; never share privileged host |
| **Immutable Pinning** | Action 40-char SHA + `# vX.Y.Z` | Pin container images by `@sha256:...` and `include:` by `ref:` SHA/tag | Pin build container image digest (`image@sha256:...`) & plugin version | Pin Action SHA + full URL when mirroring (`https://...`) |
| **Bot PR / MR CI Trigger (S11)** | `gh workflow run` + `workflow_dispatch` or GitHub App token | Project/Group Access Token (`glpat-...`) instead of `CI_JOB_TOKEN` | Gitee Personal/Enterprise Bot Token + webhook/API trigger | Dedicated bot PAT / Forgejo App token |
| **Auto-Merge** | Repo `allow_auto_merge` | "Auto-merge when pipeline succeeds" (MWPS) | Gitee Enterprise PR auto-merge after gates | Repo auto-merge when checks pass |

---

## 3. GitLab CI Discovery, Skeletons & Gotchas

### Discovery Commands
```bash
# Inspect project settings, merge method, protected branches, and recent pipelines
glab api "projects/:id" | jq '{visibility,default_branch,merge_method,auto_cancel_pending_pipelines,only_allow_merge_if_pipeline_succeeds,merge_trains_enabled}'
glab api "projects/:id/protected_branches"
glab api "projects/:id/pipelines?per_page=15" | jq '.[] | {id,ref,source,status,duration}'
glab api "projects/:id/pipelines/<pipeline-id>/jobs" | jq '.[] | {name,stage,status,duration}'
```

### Idiomatic GitLab CI Skeleton (DAG + Interruptible + Rules + Child Pipeline)

```yaml
workflow:
  rules:
    # Prevent duplicate branch + MR pipelines (classic GitLab gotcha)
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS'
      when: never
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH'
    - if: '$CI_COMMIT_TAG'

default:
  interruptible: true       # Cancel superseded MR runs; override false on release/deploy jobs
  timeout: 15m

stages: [plan, verify, gate, post]

detect-changes:
  stage: plan
  image: alpine/git@sha256:<digest>
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH'
  script:
    - sh scripts/ci/plan-gitlab.sh    # Emits generated-shards.yml when Tier 3 sharding is needed
  artifacts:
    paths: [generated-shards.yml]
    expire_in: 1 hour

lint:
  stage: verify
  needs: []                           # Start immediately in parallel without waiting for plan
  script: [make lint]

# Tier 3 Dynamic Sharding via Child Pipeline (avoids static matrix limits)
dynamic-tests:
  stage: verify
  needs: [detect-changes]
  trigger:
    include:
      - artifact: generated-shards.yml
        job: detect-changes
    strategy: depend                  # Propagate child pass/fail back to parent pipeline

ci-gate:
  stage: gate
  needs:
    - job: lint
    - job: dynamic-tests
      optional: true
  script:
    - echo "All required upstream jobs succeeded"
```

### GitLab-Specific Pitfalls to Audit
- **Duplicate pipelines**: Missing `workflow:rules` runs both a branch pipeline and an MR pipeline on every push, doubling compute.
- **Unquoted MR variables (`V1`)**: Never interpolate `$CI_MERGE_REQUEST_TITLE` or `$CI_COMMIT_REF_NAME` unquoted into `eval`/scripts.
- **Broad `CI_JOB_TOKEN` scope (`V4`)**: Enable `CI_JOB_TOKEN` inbound allowlist in Project Settings → CI/CD → Token Access.
- **Protected variables & runners (`V3`)**: Mark release credentials as **Protected + Masked** (only exposed on protected branches/tags) and isolate untrusted fork MRs onto ephemeral runners.
- **Merge Trains (`S2`/`S3`)**: On GitLab Premium/Ultimate, enable **Merged results pipelines** + **Merge Trains** instead of manual rebasing.

---

## 4. Gitee Go / Gitee Enterprise Discovery, Skeletons & Gotchas

### Discovery Checklist
- Inspect `.workflow/*.yml` (Gitee Go pipeline definitions) and `.gitee/` templates.
- If using Gitee OpenAPI (`GITEE_TOKEN`): query `/api/v5/repos/{owner}/{repo}` and `/api/v5/repos/{owner}/{repo}/branches/main/protection`; otherwise inspect **Settings → Protected Branches / Pull Request Settings / Gitee Go Pipelines** in the web UI and record findings explicitly.

### Idiomatic Gitee Go Skeleton (`.workflow/pr-ci.yml`)

```yaml
version: '1.0'
name: pr-ci
displayName: PR CI
triggers:
  trigger: auto
  pr:
    branches:
      precise: [main]
stages:
  - name: stage-verify
    displayName: Verify (Parallel)
    strategy: naturally
    trigger: auto
    steps:
      - step: build@nodejs
        name: validate
        displayName: Validate & Test
        nodeVersion: '24'
        commands:
          - make ci-verify
      - step: build@nodejs
        name: lint
        displayName: Lint
        nodeVersion: '24'
        commands:
          - make lint
```

### Gitee-Specific Pitfalls to Audit
- **Local parity (`E4`)**: Keep Gitee Go `commands:` as thin one-line calls into `Makefile` / `scripts/` so builds never lock into proprietary YAML steps.
- **Secrets on fork PRs (`V2`/`V3`)**: Keep release tokens and deployment credentials strictly out of PR-triggered pipelines; run release only on protected tag/main pipelines (`triggers.push.tags` or manual trigger).
- **Protected branch gates (`S5`)**: In Gitee repo settings, disable direct push to `main`, enable required PR reviews + Gitee Go CI gate, and enable auto-delete source branch after merge.
- **Image/tool pinning (`V5`)**: Pin custom Docker build images by `@sha256:<digest>` and read language/tool versions from `.nvmrc` / `go.mod` / `Makefile`.

---

## 5. Forgejo / Gitea Actions & Other Engines

- **Forgejo / Gitea Actions**: Reuse the patterns in [PATTERNS.md](PATTERNS.md) under `.forgejo/workflows/` or `.gitea/workflows/`, with three checks:
  1. Pin external Actions with explicit repo URLs if your instance mirrors a different default host (`uses: https://github.com/actions/checkout@<sha>`).
  2. Never run untrusted public PRs on a persistent host `act_runner` without container isolation and ephemeral workspaces (`V3`).
  3. Verify your server version supports `concurrency`, `workflow_call`, and `GITHUB_STEP_SUMMARY` before relying on them.
- **Jenkins / Bitbucket Pipelines / Buildkite / Woodpecker**:
  - Keep `Jenkinsfile` / pipeline YAML thin by delegating to `Makefile` / `scripts/`.
  - Map parallel fan-out (`parallel { ... }` in Jenkins, `parallel:` in Bitbucket, `depends_on:` DAG in Woodpecker), enforce explicit `timeout`, pin container images by digest, and protect `main` with a single required status check.
