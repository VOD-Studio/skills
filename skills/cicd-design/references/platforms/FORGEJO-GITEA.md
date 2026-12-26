# Forgejo / Gitea Actions

Identify the server and runner versions, enabled Actions service, workflow search paths, action resolution host and registered labels. Check `.forgejo/workflows/`, `.gitea/workflows/` and any documented fallback path for the installed release.

Use the instance's run details, status contexts and branch protection settings, or its documented REST API. Match the event, ref, run, job and runner before applying [Actions patterns](GITHUB-ACTIONS.md). `gh` queries against GitHub are not evidence for this instance.

- Verify support for each needed feature: token permissions, concurrency, reusable workflows, expressions, matrices, summaries, and skip/failure propagation. Avoid introducing unsupported keys in a refactor.
- Resolve external actions against the instance's configured source. Use an explicit trusted URL when needed, pin the commit, and check that the mirror and runner support its runtime.
- A familiar label such as `ubuntu-latest` may map to a persistent local runner. Verify isolation and network access before executing fork code; see [runner selection](../topics/RUNNERS.md).
- Inspect the actual check identity reported to the protected branch. If aggregate behavior differs, use the platform's enforced result rather than copying a GitHub gate verbatim.

`actionlint` can check compatible syntax only. Confirm server-side parsing, event handling and runner behavior on the target instance before reporting compatibility.
