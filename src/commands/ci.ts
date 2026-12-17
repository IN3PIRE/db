import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import { getClient, getProjectId, resolveBranch } from "../lib/client.js";

export function registerCiCmd(program: Command) {
  const ci = program.command("ci").description("CI/CD integration commands");

  // -- preview ----------------------------------------------------------------
  ci.command("preview")
    .description("Create an ephemeral branch for a PR")
    .addHelpText("after", `
Examples:
   db ci preview 42
   db ci preview 42 --from staging
   db ci preview 42 --project proj_abc123
  `)
    .argument("<pr-number>", "Pull request number")
    .option("-p, --project <id>", "Project ID")
    .option("-f, --from <branch>", "Parent branch (default: main)")
    .action(async (prNumber, options) => {
      const spinner = ora(`Creating preview branch for PR #${prNumber}…`).start();
      try {
        const client = getClient();
        const projectId = await getProjectId(options.project);
        const branchName = `pr-${prNumber}`;

        // Resolve parent
        let parentId: string | undefined;
        if (options.from) {
          const parent = await resolveBranch(client, projectId, options.from);
          parentId = parent.id;
        }

        const res = await client.createBranch(
          projectId,
          branchName,
          parentId
        );

        const branch = res.branch;
        spinner.stop();
        console.log(
          chalk.green(`\n  ✓ Preview branch created: ${branchName}\n`)
        );
        if (branch) {
          console.log(`  ${chalk.dim("Branch ID:")}  ${branch.id}`);
          const connStr = await client.getConnectionString(
            projectId,
            branch.id
          );
          console.log(`  ${chalk.dim("DSN:")}       ${connStr}`);
          console.log(
            chalk.dim(
              `\n  TIP: Set NEON_BRANCH_ID=${branch.id} in your CI env.\n`
            )
          );
        }
      } catch (err) {
        spinner.fail("Failed to create preview branch");
        console.error(chalk.red(`  ${(err as Error).message}`));
        process.exit(1);
      }
    });

  // -- cleanup ----------------------------------------------------------------
  ci.command("cleanup")
    .description("Delete stale preview branches")
    .addHelpText("after", `
Examples:
   db ci cleanup
   db ci cleanup --days 14
   db ci cleanup --dry-run
  `)
    .option("-p, --project <id>", "Project ID")
    .option("-d, --days <days>", "Delete branches older than N days", "7")
    .option("--dry-run", "Show what would be deleted without deleting")
    .action(async (options) => {
      const days = parseInt(options.days, 10);
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);

      const spinner = ora("Scanning for stale branches…").start();
      try {
        const client = getClient();
        const projectId = await getProjectId(options.project);
        const res = await client.listBranches(projectId);

        const staleBranches = (res.branches || []).filter((b) => {
          // Only target pr-* branches
          if (!b.name.startsWith("pr-")) return false;
          // Don't delete main
          if (b.name === "main") return false;
          const created = new Date(b.created_at);
          return created < cutoff;
        });

        spinner.stop();

        if (staleBranches.length === 0) {
          console.log(chalk.green("✓ No stale preview branches found."));
          return;
        }

        console.log(
          chalk.yellow(
            `\n  Found ${staleBranches.length} stale preview branch(es):\n`
          )
        );
        for (const b of staleBranches) {
          console.log(
            `  ${chalk.dim(b.id.substring(0, 8))}  ${b.name}  (created ${new Date(b.created_at).toLocaleDateString()})`
          );
        }

        if (options.dryRun) {
          console.log(chalk.dim("\n  (dry run — no branches deleted)\n"));
          return;
        }

        const deleteSpinner = ora("Deleting stale branches…").start();
        for (const b of staleBranches) {
          await client.deleteBranch(projectId, b.id);
        }
        deleteSpinner.stop();
        console.log(
          chalk.green(`\n  ✓ Deleted ${staleBranches.length} branch(es)\n`)
        );
      } catch (err) {
        spinner.fail("Cleanup failed");
        console.error(chalk.red(`  ${(err as Error).message}`));
        process.exit(1);
      }
    });

  // -- setup ------------------------------------------------------------------
  ci.command("setup")
    .description("Generate a GitHub Actions workflow for DB previews")
    .addHelpText("after", `
Examples:
   db ci setup
  `)
    .action(() => {
      const npx = "npx --yes @in3pire/db";
      const workflow = `name: Database Preview
on:
  pull_request:
    types: [opened, synchronize, reopened, closed]
  schedule:
    # Weekly cleanup of orphaned preview branches (Sunday at 3am UTC)
    - cron: "0 3 * * 0"

jobs:
  preview:
    if: github.event_name == 'pull_request'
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
          scope: '@in3pire'

      - name: Create preview branch
        if: github.event.action != 'closed'
        id: preview
        run: |
          ${npx} ci preview \${{ github.event.number }} --from main
          DSN=\$(${npx} connect pr-\${{ github.event.number }} --json | jq -r .connectionString)
          echo "dsn=\$DSN" >> "\$GITHUB_OUTPUT"
        env:
          NODE_AUTH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          NEON_API_KEY: \${{ secrets.NEON_API_KEY }}
          NEON_PROJECT_ID: \${{ secrets.NEON_PROJECT_ID }}

      - name: Teardown preview branch
        if: github.event.action == 'closed'
        run: |
          ${npx} branch delete pr-\${{ github.event.number }} --force
        env:
          NODE_AUTH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          NEON_API_KEY: \${{ secrets.NEON_API_KEY }}
          NEON_PROJECT_ID: \${{ secrets.NEON_PROJECT_ID }}

  cleanup:
    if: github.event_name == 'schedule'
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
          scope: '@in3pire'

      - name: Clean stale preview branches
        run: |
          ${npx} ci cleanup --days 14
        env:
          NODE_AUTH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          NEON_API_KEY: \${{ secrets.NEON_API_KEY }}
          NEON_PROJECT_ID: \${{ secrets.NEON_PROJECT_ID }}
`;

      console.log(
        chalk.green("\n  ✓ GitHub Actions workflow generated\n")
      );
      console.log(workflow);
      console.log(
        chalk.dim(
          "  Save this to .github/workflows/db-preview.yml in your repo.\n"
        )
      );
      console.log(
        chalk.dim(
          "  Set secrets: NEON_API_KEY and NEON_PROJECT_ID in your repo settings.\n"
        )
      );
    });
}
