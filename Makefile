GIT_COMMON_DIR := $(shell git rev-parse --path-format=absolute --git-common-dir)

SHELL := /bin/bash
.DEFAULT_GOAL := help
.PHONY: help lint lint-fix docs setup test build check-distributions deps-audit ci

ACTION_PACKAGES := $(sort $(patsubst %/package.json,%,$(shell find actions -name node_modules -prune -o -name dist -prune -o -name package.json -print)))

HOST_UID := $(shell id -u)
HOST_GID := $(shell id -g)

help: ## Display help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-30s\033[0m %s\n", $$1, $$2}'

lint: ## Execute linting
	$(call run_linter,)

lint-fix: ## Execute linting and fix
	$(call run_linter, \
		-e FIX_BIOME_FORMAT=true \
		-e FIX_BIOME_LINT=true \
		-e FIX_SPELL_CODESPELL=true \
		-e FIX_MARKDOWN=true \
		-e FIX_MARKDOWN_PRETTIER=true \
		-e FIX_YAML_PRETTIER=true \
		-e FIX_NATURAL_LANGUAGE=true \
		-e FIX_SHELL_SHFMT=true \
	)

docs: ## Generate action and public workflow documentation
	@set -eu; \
	GITHUB_TOKEN="$$(gh auth token)"; \
	export GITHUB_TOKEN; \
	docker run --rm \
		-v "$(CURDIR):/workspace" \
		-u "$(HOST_UID):$(HOST_GID)" \
		-e GITHUB_TOKEN \
		ghcr.io/hoverkraft-tech/ci-dokumentor/cli:0.6.0 \
		generate --source "actions/**/action.{yml,yaml}" ".github/workflows/!(__*).{yml,yaml}"

#############################
# Helpers
#############################
setup: ## Install locked action development dependencies
	$(call run_npm_for_packages,ci --ignore-scripts --no-audit --no-fund)

test: ## Run action source tests
	$(call run_npm_for_packages,test)

build: ## Rebuild action distributions where present
	$(call run_npm_for_packages,run --if-present build)

check-distributions: build ## Verify committed distributions match their source
	@set -eu; changes="$$(git status --porcelain --untracked-files=all -- ':(glob)actions/**/dist/**')"; \
	if [ -n "$$changes" ]; then \
		printf '%s\n' "$$changes"; \
		echo 'Run make build and commit the generated distributions.' >&2; \
		exit 1; \
	fi

deps-audit: ## Check action dependencies without changing lockfiles
	$(call run_npm_for_packages,audit)

ci: ## Install dependencies and run checks without applying fixes
	$(MAKE) setup
	$(MAKE) test
	$(MAKE) check-distributions
	$(MAKE) lint

define run_linter
	@set -eu; \
	DEFAULT_WORKSPACE="$(CURDIR)"; \
	LINTER_IMAGE="ci-github-iac-linter:latest"; \
	VOLUME="$$DEFAULT_WORKSPACE:$$DEFAULT_WORKSPACE"; \
	DEFAULT_BRANCH="$$(git -C "$$DEFAULT_WORKSPACE" rev-parse --abbrev-ref HEAD)"; \
	docker build --platform=linux/amd64 \
		--build-arg UID=$(HOST_UID) --build-arg GID=$(HOST_GID) \
		--tag "$$LINTER_IMAGE" .; \
	docker run --platform=linux/amd64 \
		-v "$(GIT_COMMON_DIR):$(GIT_COMMON_DIR):ro" \
		-v "$$VOLUME" --rm \
		-e RUN_LOCAL=true \
		-e DEFAULT_WORKSPACE="$$DEFAULT_WORKSPACE" \
		-e DEFAULT_BRANCH="$$DEFAULT_BRANCH" \
		-e IGNORE_GITIGNORED_FILES=true \
		-e USE_FIND_ALGORITHM=false \
		-e FILTER_REGEX_INCLUDE="$(filter-out $@,$(MAKECMDGOALS))" \
		-e 'FILTER_REGEX_EXCLUDE=/(\.cache|\.reports)/' \
		$(1) \
		"$$LINTER_IMAGE"
endef

#############################
# Positional filters for lint commands only
#############################
ifneq ($(filter lint lint-fix,$(firstword $(MAKECMDGOALS))),)
%:
	@:
endif

define run_npm_for_packages
	@set -eu; \
	for directory in $(ACTION_PACKAGES); do \
		npm --prefix "$$directory" $(1); \
	done
endef
