# Other CI engines

Trace the status producer, source revision, effective pipeline, worker trust, artifact handoff and final status. Prefer the engine's own semantics over translating a GitHub example line by line.

| Engine | Where to inspect | What to prove |
| --- | --- | --- |
| Jenkins | Multibranch source, `Jenkinsfile`, job configuration, shared library revision, stage logs and agent labels | Branch indexing vs actual build, `when` and `post` behavior, credential scope, unstable vs failed results and commit status publisher. Use the target controller's Declarative Linter for declarative jobs only. |
| Bitbucket Pipelines | `bitbucket-pipelines.yml`, pipelines UI, workspace and deployment variables | Combined branch and PR triggers, changeset conditions, parallel-step artifact visibility, manual deployment permissions and status on the target commit. Use the Pipelines validator. |
| Buildkite | Pipeline settings, uploaded `.buildkite/` steps, plugins, agent queues and build timeline | Dynamically uploaded dependencies, waits, soft failures, block steps and agent hooks. Validate the effective uploaded graph, not just the bootstrap file. |
| Woodpecker | `.woodpecker*`, server events, agent labels, workflow dependencies and secrets filters | Event/ref conditions, dependencies and failure propagation across workflows. Use a matching `woodpecker-cli lint` version. |

For another engine, find its native equivalents only for the task at hand. If no native validator or accessible run exists, report the checks you could perform and the unsupported assumptions. Never claim cross-engine compatibility from YAML syntax alone.
