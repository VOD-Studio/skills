# GitHub Actions

Inspect `.github/workflows/`, local actions, `workflow_call` inputs, and the check producer on the protected ref. Use the actual default branch. For GitHub Enterprise, select the matching `gh` host and repo.

## Read only what is missing

Run in the target repository, substituting the observed commit, run, attempt or job ID. Select only commands relevant to the symptom.

```bash
gh run list --commit "$SHA" --json databaseId,attempt,event,headSha,status,conclusion,url
gh run view "$RUN" --attempt "$ATTEMPT" --json jobs --jq '.jobs[] | {databaseId,name,status,conclusion,startedAt,completedAt}'
gh api "repos/{owner}/{repo}/actions/jobs/$JOB/logs"
gh api 'repos/{owner}/{repo}' --jq '{default_branch,allow_merge_commit,allow_squash_merge,allow_rebase_merge,allow_auto_merge}'
gh api "repos/{owner}/{repo}/rules/branches/$ENCODED_BRANCH"
gh api "repos/{owner}/{repo}/branches/$ENCODED_BRANCH/protection"
```

A PR test may check out a synthetic merge commit rather than the head SHA. Cross-check the PR checks, event and run attempt before concluding no run exists. Inspect relevant rulesets, bypass actors and classic protection separately. Repository-level merge options are not proof of the method actually used.

## Required checks and trust

- Use `pull_request` for untrusted checks. Do not execute untrusted code, scripts or cache contents in a privileged `pull_request_target` or `workflow_run` context. Pass metadata as quoted data, not expressions inside shell source.
- Start with read-only or empty permissions. Elevate only the job that needs access. Pin external actions to verified full commit SHAs and disable persisted checkout credentials when unnecessary.
- For an enforced workflow, avoid event-level path filters that suppress its check. Add `merge_group` if the queue needs the check. Run the full required set for the combined result.
- A gate must list every `needs` entry it reads **directly**. Use `always()` for the small result-checking job, not for publication. Require a successful plan, positive mandatory results and explicit permission for each skip. `!= 'failure'` does not prove success.
- Scope cancellation to the same PR. A concurrency group is not a durable release queue; account for pending-run replacement even when running cancellation is off.

[Runnable conditional gate](../../assets/github-gate.yml): a single npm project with `main`, `.nvmrc`, lockfile, `test` and `build` scripts. Only `docs/` is independent of the build. Tests always run; the planner fails on a bad diff. Adapt those assumptions and preserve the actual check name. Exercise the [truth table](../VERIFICATION.md) and run `actionlint` on the workflow.

## Release automation

Trace the actor and token of the event that should start the next workflow. Events produced with `GITHUB_TOKEN` can be suppressed or require approval. Inspect actual event delivery, workflow permissions and organization policy before changing authentication.

For a missing bot PR check, consider a narrowly scoped GitHub App or an explicit, authorized dispatch. The destination must accept `workflow_dispatch` and be registered on the default branch. Dispatch only for the intended bot PR ref, avoid recursion, grant `actions: write` only to the dispatcher, and verify the resulting check is attached to the expected SHA. A successful dispatch request is not a completed check.

For `release-please`, compare the manifest, package paths, generated PR and action outputs with the [release contract](../topics/RELEASE.md). Do not assume a bot-created tag will start an independent workflow. Use the emitted tag as-is and verify the published assets independently of the action's success.
