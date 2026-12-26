# Deployment: verify what is running

Start from the intended environment, workload and [published artifact](RELEASE.md). For “CI is green but production is old”, trace the chain read-only and stop at the first divergence. A release record is not evidence of a rollout.

## Follow one identity end to end

| Transition | Evidence to compare |
| --- | --- |
| Release → request | Source commit, version, immutable digest, workflow output, deployment trigger, environment and ref filters |
| Request → desired state | Approval, environment lock, selected target, manifest revision, image digest or binary checksum |
| Desired state → rollout | Controller reconciliation, generation, migration result, scheduler and pull errors, readiness, replica counts |
| Rollout → served traffic | Actual running digest per replica, rollout revision, traffic weights, routing, smoke response, health and error rate |

For multi-platform images, compare the running platform digest with the matching child of the published index. For GitOps, distinguish a manifest commit from successful reconciliation; repair the source of truth rather than silently editing managed resources.

## Design or change a rollout

- Keep environment credentials and approvals local to the protected deployment job. Promote the same verified artifact between environments. Do not grant staging jobs production rights.
- Serialize by **environment and workload**, not just version. After acquiring the lock, check that the requested revision is still desired. An older queued run must not overwrite a newer rollout. Never interrupt a migration merely because a new push arrived.
- Check compatibility of the previous and next binary with the database before changing either. Prefer expand → deploy compatible code → drain old replicas → contract. Back up or snapshot according to the recovery policy. Do not assume a down migration is safe.
- Use the existing strategy. For rolling updates, check readiness and capacity. For canaries, define comparison metrics and abort thresholds before shifting traffic. For blue/green, verify the inactive target before switching and retain the known-good target until stable.
- Bound health checks and verify the actual serving path, not just process startup. Require the expected revision and healthy traffic before declaring success.

## Recovery

On failure, stop further promotion and preserve evidence. If rollback is authorized and compatible, restore the known-good digest or revert the desired manifest, then recheck version, routing and health. For incompatible schema, lost data, unclear ownership or missing authorization, stop and identify the recovery decision. Do not perform a production rollout or rollback as a diagnostic experiment.
