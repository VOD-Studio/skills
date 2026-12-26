# Find only the evidence the task needs

Start from the reported symptom, file, run URL, or requested capability. Reuse known facts. Do not run a repository survey, query private settings, or fetch logs without a reason.

## Identify the execution path

Distinguish the **Git host** (events and merge policy), **CI engine** (where jobs actually ran), and **destination** (registry, release page, server, cluster). A GitHub PR can be checked by Jenkins and deployed by a separate reconciler. Follow the check's producer and run URL; a remote URL or unused configuration file alone does not prove which engine runs.

| Evidence | Adapter to read when needed |
| --- | --- |
| `.github/workflows/`, reusable workflows, Actions run URL | [GitHub Actions](platforms/GITHUB-ACTIONS.md) |
| `.gitlab-ci.yml`, custom CI config path, includes or child pipelines | [GitLab CI](platforms/GITLAB-CI.md) |
| `.workflow/`, Gitee Go run or UI-managed pipeline | [Gitee Go](platforms/GITEE-GO.md) |
| `.forgejo/workflows/`, `.gitea/workflows/`, instance Actions UI | [Forgejo / Gitea](platforms/FORGEJO-GITEA.md) |
| `Jenkinsfile`, `bitbucket-pipelines.yml`, `.buildkite/`, `.woodpecker*`, external checks | [Other engines](platforms/GENERIC.md) |

Follow only relevant includes, callers, local actions, build scripts, and deployment configuration. Prefer the configuration at the run's commit over today's default branch. Do not print authenticated remote URLs, secret values, or complete event payloads.

## Stop at sufficient evidence

| Question | Smallest useful evidence |
| --- | --- |
| What should run? | Trigger, event source, ref, exact SHA, conditions, dependency edges and required check identity |
| Why did it fail? | Run ID and attempt, first failing job/step, error excerpt, command, exit status, relevant versions |
| How should it build? | Existing local commands, lockfiles, runtime declarations, build outputs and consumers |
| Is a merge protected? | Effective rules for that ref, required checks and producers, strictness, queue/train, bypass and actual merge method |
| Where did time go? | Comparable completed attempts, start/end and ready times, runner class, job graph, cache hits and retries |
| What shipped? | Version/tag → resolved commit → artifact digest → promotion record → live revision |

Use read-only queries against the correct host and project. A missing CLI, inaccessible setting, partial page of results, or absent log means **unknown**, not disabled or passing. Continue with local evidence and name the smallest missing observation only when it affects the conclusion.
