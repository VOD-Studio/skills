# Design or extend a pipeline

Start at the requested outcome. “Add caching” is a change to one dependency path, not permission to design releases. “Design CI” calls for a proposal; “set up CI” calls for implementation. Do not wait for sign-off on settled decisions.

1. **Find the consumers.** Identify the checks a merge depends on, packages people install, or services that must run. Discover the [engine and existing conventions](../DISCOVERY.md). For a new repo with no history, use the local build contract; do not invent run times.
2. **Choose the smallest useful path.** For a library, run the lockfile-based install and existing checks on proposed changes. For a service, verify the same build that production will consume. For a monorepo, account for shared inputs before skipping work. Do not infer a production destination from a Dockerfile.
3. **Define event boundaries.** Match each event to a source revision, trust level, required result, and permitted side effects. Keep fork checks unprivileged. Include the queue/train event if the project uses one. Keep verification separate from protected publication and deployment.
4. **Select only justified mechanisms.** Use [architecture](../ARCHITECTURE.md) for cost and complexity decisions. Keep existing merge contracts and toolchains. If a new destination or policy genuinely blocks execution, use [decisions](../DECISIONS.md).
5. **Implement natively when requested.** Use a [release](../topics/RELEASE.md) path for distributed versions and a [deployment](../topics/DEPLOYMENT.md) path for changing running systems. Neither is implied by ordinary CI. Check event coverage and failure behavior using [verification](../VERIFICATION.md).

For a proposal, state the recommended flow and material trade-off. For implementation, report what changed and what was verified. Draw a single left-to-right graph only if the dependencies or a topology change would otherwise be hard to follow.
