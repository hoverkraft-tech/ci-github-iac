# ADR 0004 - Ansible report discovery

Proposed on 2026-12-14. Supersedes only the Ansible and Molecule file selection
rule in [ADR 0002](0002-infrastructure-test-actions.md).

## Decision

Read the validated report directory with Node's `readdir` and `withFileTypes`.
Select only regular files ending in `.xml`. This keeps directory names literal
and excludes nested files, directories and symbolic links. Keep the existing
ownership, path, collision and assertion checks.

## Context

Both actions read a single directory. The Toolkit glob helper required
`minimatch` 10 in the test packages, affected by
[GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)
and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4).
Overriding it with 11.0.13 broke `@actions/glob` 0.7.0 in the Ansible tests
because the helper calls `matchOne`. Using the same Node API locally and on the
runner removes both the dependency and the need to escape glob characters.
