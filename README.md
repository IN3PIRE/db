<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/badge/db-Neon%20Branch%20CLI-6C47FF?style=for-the-badge&logo=postgresql&logoColor=white&labelColor=1a1a2e">
  <img alt="db — Neon Postgres Branching CLI" src="https://img.shields.io/badge/db-Neon%20Branch%20CLI-6C47FF?style=for-the-badge&logo=postgresql&logoColor=white&labelColor=f0f0ff">
</picture>

# db

**Git-like branching for Postgres — create, inspect, diff, and manage Neon database branches from your terminal.**

[Quick Start](#quick-start) • [Features](#features) • [Installation](#installation) • [Configuration](#configuration) • [CLI Reference](#cli-reference) • [Contributing](CONTRIBUTING.md)

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6C47FF?style=flat-square" alt="MIT License"></a>
  <a href="https://github.com/IN3PIRE/db/releases"><img src="https://img.shields.io/github/v/release/IN3PIRE/db?style=flat-square&color=6C47FF&label=release" alt="Latest release"></a>
  <a href="https://github.com/IN3PIRE/db/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/IN3PIRE/db/test.yml?style=flat-square&label=CI" alt="CI status"></a>
  <a href="https://github.com/IN3PIRE/db/stargazers"><img src="https://img.shields.io/github/stars/IN3PIRE/db?style=flat-square&color=6C47FF" alt="GitHub stars"></a>
  <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat-square&logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/Node-22%2B-339933?style=flat-square&logo=nodedotjs" alt="Node.js 22+">
  <a href="https://console.neon.tech"><img src="https://img.shields.io/badge/powered%20by-Neon-00E599?style=flat-square" alt="Powered by Neon"></a>
</p>

</div>

---

`db` brings the workflow Git gave to code to your Postgres databases. Every feature branch, experiment, and pull request can have its own isolated Neon branch — created in seconds, with schema diffing, preview branches in CI, and a clean terminal interface.

```bash
db branch create feat/payment-redesign
# ✓ Branch "feat/payment-redesign" created

db connect feat/payment-redesign
# postgresql://neondb_owner:••••@ep-cool-wine-123456.us-east-2.aws.neon.tech/neondb

db branch diff feat/payment-redesign main
# Schema diff table: added, removed, and modified tables and columns

db branch merge feat/payment-redesign main --dry-run
# Preview the schema diff before applying any changes

db branch delete feat/payment-redesign --force
# ✓ Branch "feat/payment-redesign" deleted.
```

---

## Why Branch Your Database?

| Challenge | How `db` helps |
| --- | --- |
| Shared development database chaos | Every developer works on an isolated Neon branch. |
| "Who changed this schema?" | `db branch diff` compares branches before changes reach main. |
| Slow staging environments | Create a branch in seconds and delete it when finished. |
| Risky migrations | Preview changes with `db branch diff` and `merge --dry-run`. |
| Missing rollback points | `db restore` creates a snapshot branch from any point in time. |
| Manual PR cleanup | `db ci preview` and `db ci cleanup` automate preview databases. |

```text
main ──┬── alice/user-auth
       ├── bob/payments
       ├── pr-123
       └── staging
```

---

## Quick Start

**1. Authenticate**

```bash
db auth login
# → Paste your Neon API key
# → Select a default project
```

**2. Create a branch**

```bash
db branch create feat/awesome-feature
# ✓ Branch "feat/awesome-feature" created
```

**3. Get its connection string**

```bash
db connect feat/awesome-feature
# ✓ feat/awesome-feature
# postgresql://neondb_owner:••••@ep-cool-123.us-east-2.aws.neon.tech/neondb
```

To capture the connection string in scripts, use JSON output:

```bash
export DATABASE_URL="$(db connect feat/awesome-feature --json | jq -r .connectionString)"
```

**4. Inspect schema changes**

```bash
db branch diff feat/awesome-feature main
```

**5. Preview or apply changes**

```bash
db branch merge feat/awesome-feature main --dry-run   # preview
db branch merge feat/awesome-feature main             # apply additive column changes
```

> **Tip:** `db git sync` creates a Neon branch for every local Git branch.

**6. Clean up**

```bash
db branch delete feat/awesome-feature --force
# ✓ Branch "feat/awesome-feature" deleted.
```

---

## Features

### Branch management

- Create, list, inspect, rename, search, and delete branches
- Protect critical branches (such as `main`) from deletion or rename
- Organize branches with local tags
- Set a project default branch and auto-expiration (TTL) policies
- Bulk-prune stale branches with `--dry-run` support

### Schema inspection

- `db branch diff` compares tables and columns between two branches
- `db branch schema` shows tables, columns, types, nullability, defaults, and indexes
- `db branch tables` lists tables in a branch
- `db branch merge --dry-run` previews changes before applying them
- `db export` writes a branch schema (and optionally data) to SQL

### CI/CD integration

- Per-PR preview databases with `db ci preview`
- Scheduled cleanup of stale preview branches with `db ci cleanup`
- Generate a GitHub Actions workflow with `db ci setup`
- Mirror Git branches to Neon with `db git sync` and `db git status`

### Data operations

- Run ad-hoc SQL with `db query` (table or JSON output, row limit)
- Export schema and data with `db export`
- Load SQL fixtures with `db seed` (optionally dropping existing tables first)
- Open an interactive `psql` session with `db shell`

### Operations and governance

- Compute endpoint management (`db endpoint`)
- Role inspection (`db role`)
- Multi-project support (`db project`)
- Local audit trail (`db log`)
- Branch lineage visualization (`db timeline`)
- Configuration diagnostics (`db doctor`)
- Restore points and branch resets (`db restore`, `db reset`)
- Live branch monitoring (`db watch`)
- Shell completions for Bash and Zsh
- JSON output on commands for scripting and automation

---

## Installation

### Prerequisites

- **Node.js 22+**
- **Neon account** — [sign up free](https://console.neon.tech)
- **GitHub Personal Access Token** with `read:packages` scope — [create one](https://github.com/settings/tokens)

### 1. Configure GitHub Packages

`@in3pire/db` is distributed through GitHub Packages. Add the registry and token to your npm configuration:

```bash
echo "@in3pire:registry=https://npm.pkg.github.com" >> ~/.npmrc
echo "//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN" >> ~/.npmrc
```

### 2. Install the CLI

```bash
# Global installation
npm install -g @in3pire/db

# Verify
db --version
# 0.11.1

# Or run without installing
npx @in3pire/db branch list
```

### 3. Verify your setup

```bash
db doctor
db auth login
```

---

## Configuration

Set up once; use it in every project.

```bash
# Interactive setup (recommended)
db auth login

# Or via environment variables
export NEON_API_KEY=your-api-key
export NEON_PROJECT_ID=your-project-id
```

Or create a `.env` file in your project root:

```dotenv
NEON_API_KEY=your-api-key
NEON_PROJECT_ID=your-project-id
```

### Configuration priority

Settings are resolved in the following order:

1. **CLI flags** (highest) — e.g. `db branch list --project proj_custom`
2. **Saved configuration** — set with `db auth login`, `db auth set-project`, `db project switch`, or `db config set`
3. **Environment variables / `.env`** (lowest) — ideal for CI and container environments

```bash
# Flag overrides everything for this command
db branch list --project custom-project-id

# Saved config takes precedence when no flag is given
db project switch my-project-id

# Environment variables act as a fallback
NEON_PROJECT_ID=other-id db branch list
```

Stored configuration lives at `~/.config/in3pire-db/config.json` and includes protected branches, tags, and operation history.

---

## Integration Examples

### Prisma

```bash
export DATABASE_URL="$(db connect feat/my-feature --json | jq -r .connectionString)"
npx prisma migrate dev
```

### Drizzle

```ts
import { execSync } from "node:child_process";
import { drizzle } from "drizzle-orm/node-postgres";

const { connectionString } = JSON.parse(
  execSync("db connect feat/my-feature --json").toString()
);

export const db = drizzle(connectionString);
```

### SQL clients

```bash
# Built-in psql shell
db shell feat/my-feature

# Or use any client with a connection string
psql "$(db connect feat/my-feature --json | jq -r .connectionString)"
pgcli "$(db connect feat/my-feature --json | jq -r .connectionString)"
```

### GitHub Actions

```yaml
name: Preview Database

on:
  pull_request:
    types: [opened, synchronize, reopened, closed]

jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: read

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          registry-url: https://npm.pkg.github.com
          scope: "@in3pire"

      - name: Install db CLI
        run: npm install -g @in3pire/db
        env:
          NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}

      - name: Create preview database
        if: github.event.action != 'closed'
        id: db
        run: |
          db ci preview ${{ github.event.number }} --from main
          DSN=$(db connect pr-${{ github.event.number }} --json | jq -r .connectionString)
          echo "dsn=$DSN" >> "$GITHUB_OUTPUT"
        env:
          NEON_API_KEY: ${{ secrets.NEON_API_KEY }}
          NEON_PROJECT_ID: ${{ secrets.NEON_PROJECT_ID }}

      - name: Run tests
        if: github.event.action != 'closed'
        run: npm test
        env:
          DATABASE_URL: ${{ steps.db.outputs.dsn }}

      - name: Clean up preview database
        if: github.event.action == 'closed'
        run: db branch delete pr-${{ github.event.number }} --force
        env:
          NEON_API_KEY: ${{ secrets.NEON_API_KEY }}
          NEON_PROJECT_ID: ${{ secrets.NEON_PROJECT_ID }}
```

Add `NEON_API_KEY` and `NEON_PROJECT_ID` to your repository secrets.

---

## CI/CD Integration

### Automatic PR preview databases

Generate a workflow template in one command:

```bash
db ci setup > .github/workflows/db-preview.yml
```

The generated workflow:

- Creates a preview branch when a PR is opened or updated
- Deletes the branch when the PR is closed
- Runs a weekly cleanup of stale `pr-*` branches

Before committing it, make sure the workflow can install `@in3pire/db` from GitHub Packages by adding the `actions/setup-node` step shown in the [GitHub Actions example](#github-actions) with `registry-url`, `scope: "@in3pire"`, and `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.

Then configure these repository secrets:

- `NEON_API_KEY`
- `NEON_PROJECT_ID`

### Manual CI commands

```bash
# Create a preview branch for PR #123
db ci preview 123

# Preview stale branches
db ci cleanup --days 14 --dry-run

# Delete stale preview branches older than 14 days
db ci cleanup --days 14
```

### Git branch mirroring

Synchronize local Git branches to prefixed Neon branches:

```bash
# Preview what would be created
db git sync --dry-run

# Create missing Neon branches (default prefix: git-)
db git sync

# Check the mapping
db git status
# ✓ main        → git-main        (exists)
# ✓ feat/auth   → git-feat/auth   (exists)

# Remove prefixed Neon branches with no matching Git branch
db git sync --prune
```

Use `--prefix <prefix>` to change the naming scheme.

---

## CLI Reference

Run `db <command> --help` for full option details. `-p, --project <id>` is available on project-scoped commands.

<details>
<summary><b>Authentication and configuration</b></summary>

```bash
db auth login [api-key]             # Authenticate with a Neon API key
db auth status                      # Show current authentication status
db auth logout                      # Clear stored credentials
db auth set-project <project-id>    # Set the default project

db config list [--json]             # Show all local configuration
db config get <key>                 # Read a configuration value
db config set <key> <value>         # Update a configuration value
```

</details>

<details>
<summary><b>Branch management</b> — <code>db branch</code> (alias <code>br</code>)</summary>

```bash
db branch list [--json] [--tags]                 # List branches
db branch create <name> [--from <branch>] [--latest]
db branch delete <name-or-id> [--force|--yes]    # alias: rm
db branch rename <old-name> <new-name>
db branch inspect <name-or-id> [--json]
db branch search <pattern> [--json] [--tags]

db branch protect <name-or-id>
db branch unprotect <name-or-id>
db branch tag <name-or-id> <tag>
db branch untag <name-or-id>
db branch set-default <name-or-id>
db branch set-expiration <name-or-id> <iso-date|never>
```

</details>

<details>
<summary><b>Schema and diff</b></summary>

```bash
db branch diff <branch-a> [branch-b] [--schema <schema>]
db branch schema <name-or-id> [--schema <schema>] [--json]
db branch tables <name-or-id> [--schema <schema>]
db branch merge <source> <target> [--schema <schema>] [--dry-run]
```

`diff` defaults to comparing against `main`; `--schema` defaults to `public`.

</details>

<details>
<summary><b>Connection and data operations</b></summary>

```bash
db connect [branch-name] [--pooled] [--json]     # alias: conn
db query <branch> <sql> [--json] [--limit <n>]
db export <branch> [-o <file>] [--schema <schema>] [--data]
db seed <branch> <file> [--drop-first]
db shell [branch] [--pooled]
```

</details>

<details>
<summary><b>Git integration</b></summary>

```bash
db git sync [--prefix git-] [--dry-run] [--prune]
db git status [--prefix git-]
```

</details>

<details>
<summary><b>CI/CD</b></summary>

```bash
db ci preview <pr-number> [--from <branch>]
db ci cleanup [--days <days>] [--dry-run]
db ci setup
```

</details>

<details>
<summary><b>Compute endpoints, roles, and projects</b></summary>

```bash
db endpoint list [--json]                        # alias: ep
db endpoint create <branch-id> [--read-only]
db endpoint delete <endpoint-id> [--force|--yes] # alias: rm
db endpoint inspect <endpoint-id>

db role list <branch> [--json]

db project list [--json]                         # alias: proj
db project switch <project-id>
db project current
db project inspect [--json]
```

</details>

<details>
<summary><b>Maintenance and utilities</b></summary>

```bash
db restore <branch> [name] [--from <branch>]     # Create a restore-point branch
db reset <branch> [--to <branch>] [--force|--yes]
db prune [--older-than <days>] [--except <names...>] [--dry-run] [--force|--yes]
db watch [--interval <seconds>] [--number <n>]
db log show [--json] [--number <n>]
db log clear
db timeline [branch] [--json]
db doctor
db completion bash|zsh
db version
db update [--check] [--canary]
```

</details>

---

## Development

```bash
# Clone and install
git clone https://github.com/IN3PIRE/db.git
cd db
npm install

# Common commands
npm run dev          # Run the CLI with tsx
npm test             # Run the test suite (Vitest)
npm run build        # Compile TypeScript to dist/

# Try a command locally
npm run dev -- branch list
```

### Branch naming rules

Branch names must:

- Start with an alphanumeric character
- Contain only `a-z`, `A-Z`, `0-9`, `_`, `.`, and `-`
- Be at most 63 characters long

**Valid:** `feat/auth`, `staging_v2`, `exp.oauth`  
**Invalid:** `-hyphen-start`, `my@branch`, names longer than 63 characters

---

## Contributing

Contributions are welcome. Here is how you can help:

- [Report a bug](https://github.com/IN3PIRE/db/issues/new?template=bug_report.md)
- [Request a feature](https://github.com/IN3PIRE/db/issues/new?template=feature_request.md)
- Improve documentation
- Submit a pull request
- Star the repository

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and the pull request process.

---

<div align="center">

### Links

[Releases](https://github.com/IN3PIRE/db/releases) • [Issues](https://github.com/IN3PIRE/db/issues) • [Discussions](https://github.com/IN3PIRE/db/discussions) • [Changelog](CHANGELOG.md) • [Contributing](CONTRIBUTING.md) • [Neon](https://neon.tech)

<sub>Built with TypeScript • Powered by <a href="https://neon.tech">Neon</a> • Licensed under <a href="LICENSE">MIT</a></sub>

</div>
