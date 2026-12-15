# Continuous Integration - GitHub - IaC

<div align="center">
  <img src=".github/logo.svg" width="60" alt="CI GitHub IaC logo" />
</div>

![GitHub Verified Creator](https://img.shields.io/badge/GitHub-Verified_Creator-4493F8?logo=github)
[![Continuous Integration](https://github.com/hoverkraft-tech/ci-github-iac/actions/workflows/__main-ci.yml/badge.svg)](https://github.com/hoverkraft-tech/ci-github-iac/actions/workflows/__main-ci.yml)
[![GitHub tag](https://img.shields.io/github/tag/hoverkraft-tech/ci-github-iac?include_prereleases=&sort=semver&color=blue)](https://github.com/hoverkraft-tech/ci-github-iac/releases/)
[![License](https://img.shields.io/badge/License-MIT-blue)](#license)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

## Overview

Run Ansible playbooks, Molecule scenarios and OpenTofu tests from GitHub Actions.
For VM tests, [create a disposable guest](actions/vm/create/README.md#compose-the-vm-actions),
check it with Goss and remove it in the same job.

## Prerequisites

Use GitHub.com and a runner that supports same-repository `$/` references.
Pin external actions and workflows to a reviewed commit SHA.

Use a Linux runner with your tests and their pinned dependencies. For VM
jobs, use an ephemeral x86-64 runner with KVM and network access.

## Actions

### Ansible and OpenTofu

- [Test Ansible](actions/ansible/test/README.md) - Run playbooks and collection sanity checks.
- [Test Molecule scenarios](actions/ansible/test-molecule/README.md) - Run the scenario defined by your project.
- [Test OpenTofu](actions/opentofu/test/README.md) - Run native module tests with a pinned runtime.

### Virtual machines

- [Create a VM](actions/vm/create/README.md) - Start an isolated guest from your configuration.
- [Test a VM](actions/vm/test/README.md) - Run Goss assertions and collect JUnit reports.
- [Destroy a VM](actions/vm/destroy/README.md) - Verify guest deletion and remove private runtime files.

### Reporting

- [Retain native reports](actions/retain-native-reports/README.md) - Stage validated results for the shared reporting workflow.

## Getting started

Compose `vm/create`, `vm/test` and `vm/destroy` in the same job, pinning all three
to the same reviewed commit SHA. Pass the `vm` output from creation to each test
step and destruction. Molecule scenarios can also target that VM using its SSH
outputs in their inventory. Schedule destruction with `always()` so cleanup runs
after test or reporting failures.

Start with the [workflow example](actions/vm/create/README.md#compose-the-vm-actions).
The [creation guide](actions/vm/create/README.md#choose-a-backend) explains the
backend choice and configuration format.
Each action's readme documents its inputs, outputs and failure behavior.
GitHub reporting needs `pull-requests: write` for PR comments. Publish only reports
suitable for your repository's visibility.

See the [documentation index](docs/README.md) for additional guides.

## Contributing

See the [contributing guidelines](CONTRIBUTING.md) for local checks and release conventions.

## License

[MIT](LICENSE). Copyright [Hoverkraft](https://hoverkraft.cloud).
