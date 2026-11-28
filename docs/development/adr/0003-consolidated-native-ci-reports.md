# ADR 0003: Consolidated native CI reports

Date: 2026-11-28.

Status: Accepted. Supersedes the per-action publication and synthetic scenario
status reports in [ADR 0002](0002-infrastructure-test-actions.md).

## Decision

Test actions own execution, native result validation and safe retention. They
register expected evidence before executing tests and finalize it through common
`record-ci-reports`, including after failures. The shared staging helper retains
only bounded regular XML files; runtime state, environments and logs stay private.

One outer common `ci-reports` workflow publishes annotations, summaries and the
consolidated comment. Its success means reporting succeeded. A separate
`CI complete` gate requires all producers and reporting to succeed, including VM
cleanup. Workflows continue to own VM lifetime and unconditional destruction.

Remove `comment` and `report-name` inputs and export `report-artifact-id` for
inspection. Ordinary consumers need no artifact inventory. Stop inventing JUnit
test cases for command execution or cleanup; those failures remain action failures.
Native assertion counts now describe actual tests only.

## Consequences

This requires a breaking release. Consumers remove per-action reporting options
and add one outer reporting call and completion gate. Producers need read access
to Actions and contents; publication permissions belong to the reporting job.

Hosted action tests inspect retained bytes and native outcomes. Only after their
assertions succeed may tests delete their own deliberately failing fixture results
and registrations, so those fixtures do not become real consolidated CI findings.

The [common reporting contract](https://github.com/hoverkraft-tech/ci-github-common/blob/feat/native-github-coverage/docs/usage/ci-reports.md)
owns formats, discovery and publisher behavior. Common is released first, followed
by the language provider and this migration; candidate pins are replaced with
released SHAs before merging.
