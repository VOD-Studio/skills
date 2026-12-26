# Gitee Go / Gitee Enterprise

A Gitee remote does not imply Gitee Go. Match the status on the change request to its pipeline or external service. Inspect `.workflow/*.yml`, referenced templates and the effective pipeline revision in the UI. `.gitee/` may contain only repository templates.

- **No run:** compare the trigger mode, PR target, push/tag branch patterns, enabled state and actual event. Check the repository's required status and the exact name reported by the pipeline.
- **Pending or skipped:** inspect stage order, step conditions, runner group, parallel limits and any manual gates. Check the final pipeline outcome for both a failed step and a deliberate skip; do not assume GitHub `needs` semantics.
- **Different local result:** compare the selected build plugin, runtime, checkout and working directory with the repository's lockfile and local command. Use thin `commands` steps. Pin supported build images by digest; record version constraints where plugins cannot be content-pinned.
- **Privileges:** distinguish PR checks from protected release/deploy triggers. Verify secret bindings, runner isolation, branch rules and approval rights in the correct organization. Do not infer push rights from repository visibility.

Query only documented read endpoints available for the instance, or use the repository's branch protection and pipeline settings pages. If unavailable, label those facts unknown. Validate with the instance's editor/schema and inspect run details for the actual event. Saving settings or starting a dry run with side effects requires separate authorization.
