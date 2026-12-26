# Release: prove what consumers receive

A release publishes a version. A [deployment](DEPLOYMENT.md) changes a running environment. Do not create one merely because the other exists. Preserve the existing release model unless changing it is the task.

## Trace the version decision

- Identify the real consumers, version source, tag format, package paths, supported channels and releasing commit types. Check generated output, not just configuration. A hidden changelog entry and a non-releasing change are distinct concepts.
- For release PRs/MRs, compare the generated version and changelog against commits since the last release, including concurrent merges. Verify the bot's checks before merging. Updating the base does not regenerate release metadata.
- For `release-please`, inspect the manifest and package-specific overrides. For an intentional pre-1.0 policy, check the initial version and both pre-major bump flags against the desired first, feature and breaking releases. Do not reset an existing package's history or assume `0.1.0` is universal. Remove one-off version overrides after use.
- For automated releases, verify which merges actually qualify and how duplicate triggers are suppressed. For manual tags, verify the selected ref, authorized actor, ancestry and channel. Never derive a retry target from the latest branch tip.

## Build and promote artifacts

Use this sequence for distributed build outputs, not a changelog-only release. Map each operation to the project's actual commands; do not install a publish step until the preceding checks exist.

1. Resolve the intended tag or source to an exact commit, including dereferencing annotated tags. Check out that commit. Record version, source, toolchain and expected artifact set. Reject a moved tag or conflicting published identity.
2. Build once from those inputs. Exercise the same build/package path in PR validation without production credentials, signing or public writes. A local registry or staging repository may be needed to test a multi-platform manifest.
3. Verify the candidate in an isolated staging area or draft when supported. Download the actual outputs, compare digests, check platform coverage and smoke-test the consumer path. Attach required signatures, SBOM and provenance to the verified identities. If drafts are unavailable, verify locally before the irreversible upload.
4. Only after authorization, promote the verified bytes, not a rebuild. Serialize competing version and channel writes. Re-read the publication and check every expected asset and alias by digest. Updating a floating alias must not downgrade a newer version.

## Recover safely

| Observed state for the requested version | Action within the authorized scope |
| --- | --- |
| Confirmed absent | Start a candidate for the verified source |
| Matching partial candidate | Reconcile missing outputs and repeat verification before promotion |
| Already published, same source and digests | Treat as complete; reconcile only separately requested downstream work |
| Conflicting digest, moved tag, unknown owner, unreadable or ambiguous state | Stop writes and report the mismatch or missing evidence; never delete or overwrite to make a retry pass |

Bound retries for transient visibility delays. Check the exact version after a timeout before attempting another write. A successful workflow, a created tag, or a draft alone does not prove availability to consumers.
