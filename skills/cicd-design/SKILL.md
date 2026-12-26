---
name: cicd-design
description: Design, debug, audit, optimize, or refactor CI/CD pipelines. Use for new CI, missing or failed runs, pending checks, duplicate builds, slow or flaky jobs, merge gates, release automation, and deployment drift. Supports GitHub Actions, GitLab CI, Gitee Go, Forgejo/Gitea Actions, and other engines including Jenkins and Bitbucket Pipelines.
---

# CI/CD engineering

Solve the requested problem, not every problem in the pipeline. **Default to zero questions.** Answer in the user's language.

## Choose the shortest path

An explanation, review, diagnosis, or design proposal is read-only. A request to fix, set up, optimize, or refactor authorizes the corresponding in-scope edits. Respect narrower instructions. For a terminology question, just explain the term.

| Read only the matching guide | Trigger | Stop when |
| --- | --- | --- |
| [Debug](references/workflows/DEBUG.md) | A run is missing, stuck, red, unexpectedly repeated, or delivered the wrong version | The cause is evidenced or the missing evidence is isolated; fix only if requested |
| [Audit](references/workflows/AUDIT.md) | Assess risks, correctness, or safety | Report findings and material unknowns; no remediation phase by default |
| [Design](references/workflows/DESIGN.md) | Add CI, release, deployment, or a specific capability | Deliver the requested plan or implement the smallest viable change |
| [Optimize](references/workflows/OPTIMIZE.md) | Improve latency, cost, throughput, or reliability | Identify the limiting factor; distinguish measured gains from projections |
| [Refactor](references/workflows/REFACTOR.md) | Simplify or deduplicate an existing pipeline | Preserve externally visible behavior and verify equivalence |

For mixed requests, reuse evidence and follow only the relevant paths. Diagnose a failure before optimizing or rearranging it. Do not turn a local fix into an audit.

## Work autonomously within scope

- Use explicit instructions, then repository policy and existing conventions, then observed evidence, then a safe reversible default. Leave unrelated settings alone.
- Inspect the named run or file first. Use [discovery](references/DISCOVERY.md) only for missing facts and the relevant engine. Do not collect a full baseline for a focused task.
- Do not ask for routine implementation choices or approval of an already authorized change. If a consequential choice **blocks** progress, use [decisions](references/DECISIONS.md). Finish independent work first.
- Permission to edit files is not permission to change remote protections, grant access, incur new infrastructure costs, trigger external runs, publish, or deploy. Require explicit scope for those operations; never ask for credentials in chat.

## Preserve these properties

- Untrusted code and data cannot reach privileged credentials, trusted caches, or persistent internal runners. Use minimal permissions and immutable dependency identities across trust boundaries.
- Required checks must report for every protected event. A failed, cancelled, missing, or unexpectedly skipped prerequisite cannot turn green. A separate summary job is optional.
- Trace [releases](references/topics/RELEASE.md) and [deployments](references/topics/DEPLOYMENT.md) to the exact source and artifact. Never silently overwrite a published version or promote unverified output.

## Finish

Verify changed behavior using [the relevant checks](references/VERIFICATION.md). Lead with the answer or change, supporting evidence, and any remaining risk. Separate local checks from observed CI and pending work. Show a diagram only when it clarifies topology. No routine questionnaires, approval rounds, tier labels, decision logs, or repeated summaries.
