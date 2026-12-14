# ADR 0003: Consolidated native CI reports

Date: 2026-11-28.

Status: Accepted. Supersedes the per-action publication and synthetic scenario
status reports in [ADR 0002](0002-infrastructure-test-actions.md).

## Decision

Test actions run the tools and validate their native results. The shared
[retention action](../../../actions/retain-native-reports/README.md) stages
regular XML files and passes them to Common's `prepare-ci-reports`, including
after test failures. Runtime state, environments and raw logs stay private.

The caller runs [publish-ci-reports](https://github.com/hoverkraft-tech/ci-github-common/blob/7.0.1/.github/workflows/publish-ci-reports.md#consumer-workflow)
once to publish annotations, a summary and one PR comment. A separate
`CI complete` job uses `check-jobs` to require successful producers, reporting
and VM cleanup. Workflows own VM lifetime and unconditional destruction.
Command and cleanup failures fail their jobs without adding synthetic JUnit tests.

### Ansible and Molecule report discovery

The amendment proposed on 2026-12-14 replaces the Ansible file selection rule
in [ADR 0002](0002-infrastructure-test-actions.md).

Both actions read one validated directory with Node's `readdir` and
`withFileTypes`. They select regular files ending in `.xml` directly inside it.
Directory names are literal, including glob characters. Nested paths, directories
and symbolic links are excluded. Ownership, path, collision and assertion checks
still apply.

At the time of the proposal, `@actions/glob` 0.7.0 relied on `minimatch` 10,
affected by [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)
and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4).
An override to 11.0.13 broke the helper's `matchOne` call in the Ansible tests.
Reading directory entries directly removes that dependency in tests and on runners.

## Consequences

This requires a breaking release. Consumers remove the `comment` and
`report-name` inputs and add one reporting job and one completion check.
The `report-artifact-id` output supports inspection. Report discovery requires
no artifact inventory. Producers need read access to Actions and contents.
Only the reporting job needs publication permissions.

Hosted action tests inspect retained bytes and native outcomes before discarding
deliberately failing fixture results. This keeps fixture failures out of the
consolidated report without hiding failed assertions.
