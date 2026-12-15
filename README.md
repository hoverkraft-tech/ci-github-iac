<!-- header:start -->

# Continuous Integration - GitHub - IaC

<div align="center">
  <img src=".github/logo.svg" width="60px" align="center" alt="hoverkraft-tech/ci-github-iac" />
</div>

---

<!-- header:end -->

![GitHub Verified Creator](https://img.shields.io/badge/GitHub-Verified_Creator-4493F8?logo=github)
[![Continuous Integration](https://github.com/hoverkraft-tech/ci-github-iac/actions/workflows/__main-ci.yml/badge.svg)](https://github.com/hoverkraft-tech/ci-github-iac/actions/workflows/__main-ci.yml)

<!-- badges:start -->

[![Release](https://img.shields.io/github/v/release/hoverkraft-tech/ci-github-iac)](https://github.com/hoverkraft-tech/ci-github-iac/releases)
[![License](https://img.shields.io/github/license/hoverkraft-tech/ci-github-iac)](http://choosealicense.com/licenses/mit/)
[![Stars](https://img.shields.io/github/stars/hoverkraft-tech/ci-github-iac?style=social)](https://img.shields.io/github/stars/hoverkraft-tech/ci-github-iac?style=social)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/hoverkraft-tech/ci-github-iac/blob/main/CONTRIBUTING.md)

<!-- badges:end -->

## Overview

Run Ansible playbooks, Molecule scenarios and OpenTofu tests from GitHub Actions.
For VM tests, [create a disposable guest](actions/vm/create/README.md#compose-the-vm-actions),
check it with Goss and remove it in the same job.

## Prerequisites

Use GitHub.com and a runner that supports same-repository `$/` references.
Pin external actions and workflows to a reviewed commit SHA.

Use a Linux runner with your tests and their pinned dependencies. For VM
jobs, use an ephemeral x86-64 runner with KVM and network access.

<!-- actions:start -->

## Actions

| Action                                                               | Description                                                                  |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Retain native IaC reports](actions/retain-native-reports/README.md) | Stage only bounded native XML files and finalize the common report contract. |

### Ansible

| Action                                                             | Description                                                                            |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| [Ansible - Test Molecule](actions/ansible/test-molecule/README.md) | Run molecule tests and retain validated native evidence for consolidated CI reporting. |
| [Ansible - Test](actions/ansible/test/README.md)                   | Run Ansible tests and retain validated native evidence for consolidated CI reporting.  |

### OpenTofu

| Action                                             | Description                                                                            |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [OpenTofu - Test](actions/opentofu/test/README.md) | Run opentofu tests and retain validated native evidence for consolidated CI reporting. |

### VM

| Action                                       | Description                                                                      |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| [VM - Create](actions/vm/create/README.md)   | Create an isolated disposable VM, rolling back resources if startup fails.       |
| [VM - Destroy](actions/vm/destroy/README.md) | Delete an owned VM, verify deletion and remove its runtime directory.            |
| [VM - Test](actions/vm/test/README.md)       | Run vm tests and retain validated native evidence for consolidated CI reporting. |

<!-- actions:end -->

<!-- workflows:start -->
<!-- workflows:end -->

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

<!-- contributing:start -->

## Contributing

Contributions are welcome! Please see the [contributing guidelines](https://github.com/hoverkraft-tech/ci-github-iac/blob/main/CONTRIBUTING.md) for more details.

<!-- contributing:end -->

<!-- security:start -->
<!-- security:end -->

<!-- license:start -->

## License

This project is licensed under the MIT License.

SPDX-License-Identifier: MIT

Copyright © 2026 hoverkraft-tech

For more details, see the [license](http://choosealicense.com/licenses/mit/).

<!-- license:end -->
