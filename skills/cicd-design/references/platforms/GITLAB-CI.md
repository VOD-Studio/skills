# GitLab CI/CD

Inspect the configured CI path, `include` chain, `extends`, component versions, project settings and expanded configuration. A child or downstream pipeline has its own source, variables and permissions.

## Read-only discovery

Run only the relevant queries in the selected project. Use the project and host of the actual pipeline, especially for fork MRs.

```bash
glab api 'projects/:id' | jq '{default_branch,merge_method,auto_cancel_pending_pipelines,only_allow_merge_if_pipeline_succeeds,merge_trains_enabled}'
glab api 'projects/:id/protected_branches'
glab api "projects/:id/pipelines/$PIPELINE" | jq '{sha,ref,source,status,duration,queued_duration}'
glab api "projects/:id/pipelines/$PIPELINE/jobs?include_retried=true" | jq '.[] | {id,name,stage,status,duration,queued_duration}'
glab api "projects/:id/pipelines/$PIPELINE/bridges"
```

Check pagination when analyzing a whole pipeline. A bridge is not the child test result; follow its downstream pipeline ID.

## Job existence before execution

- `workflow:rules` decides whether a pipeline exists. Job `rules` decide which nodes exist inside it. Check the **first matching rule** for MR, default-branch push, tag, schedule and child sources as applicable. Restrict duplicate branch-pipeline suppression to the intended push source.
- Every non-optional `needs` edge requires its producer on every path where its consumer exists. Use shared rules for a planner and its consumer, including tags. Avoid mixing implicit job defaults with explicit MR rules.
- `needs:optional` handles a deliberately absent job, not a failed producer or missing required test. Do not add it to silence a configuration error. Check `allow_failure`, manual jobs, and final pipeline status.
- For dynamic children, require a successful planner and a valid generated configuration. Propagate child status through `trigger:strategy: mirror` where supported; test older `depend` semantics before relying on them. Use `parent_pipeline` rules inside the child. Never interpret invalid output as an empty suite.
- Use protected variables, environments and runner pools. Check who can start a fork pipeline in the parent project. Limit job-token reach. Confirm merged-results pipelines and merge trains actually exercise the combined revision.

[Runnable npm example](../../assets/gitlab-verify.yml): GitLab 16.10+ with isolated Node runners, a lockfile, a build producing `dist/index.js` and tests that consume the build. A shared rule set includes both jobs on MR, default-branch push and tag push. Only MR work is interruptible. No independent gate is needed when the project enforces successful pipelines.

Validate with the target instance's CI Lint or `glab ci lint`, inspecting merged YAML and event-specific job sets. Check server support for version-sensitive features. Local YAML parsing alone does not evaluate rules or prove an include resolves.
