# Contributing

## Branch structure

```text
<version-branch>
├── <version-branch>-dev
│   └── feat/search-filters
├── <version-branch>-fit
│   └── fix/empty-search
└── <version-branch>-refactor
    └── refactor/query-parser
```

Create the three intermediate branches from the version branch. Create task branches as work is assigned. A task merges into its parent, and the intermediate branch merges into the version branch when its batch of work is ready.

| Parent | Work | Example task branch |
|---|---|---|
| Dev | Features and planned development | `feat/search-filters` |
| Fit | Bug fixes and adjustments | `fix/empty-search` |
| Refactor | Internal restructuring that preserves behavior | `refactor/query-parser` |

The branch names above use the version branch name as a prefix so multiple versions can have their own Dev, Fit and Refactor branches. Look up the active version in [Status](docs/STATUS.md) and the release history in [Changelog](CHANGELOG.md).

## Confirm the branch plan

Before starting a task, check the current branch and the worktree with `git status --short --branch`. If the owner has yet to specify the Git workflow, confirm the version branch, task parent, task branch, merge target and whether to integrate locally or through a GitHub PR. Wait for that confirmation before starting implementation or creating or switching branches. Show the actual branch names in the confirmation.

> This fix belongs under the active version's Fit branch. May I create `fix/empty-search` from that branch and open a PR back into it? The PR would require pushing the task branch to `origin`.

Keep existing worktree changes out of the task commit. Get explicit approval before pushing.

## Create branches

The examples use Git Bash. Set `version_branch` to the exact branch recorded in Status. Run each creation command only when the corresponding branch is needed and does not already exist.

```bash
version_branch='<version-branch>'
git branch "${version_branch}-dev" "$version_branch"
git branch "${version_branch}-fit" "$version_branch"
git branch "${version_branch}-refactor" "$version_branch"
```

For a bug fix, create the task branch from Fit:

```bash
git switch -c fix/empty-search "${version_branch}-fit"
```

For a feature or refactor, the equivalent commands are:

```bash
git switch -c feat/search-filters "${version_branch}-dev"
git switch -c refactor/query-parser "${version_branch}-refactor"
```

## Commit the task

Verify the change using the repository's required checks. Stage the specific files for the task and review the staged diff.

Write English commit messages with an imperative summary. The header format is `type(scope): summary`, with an optional scope in parentheses. Use `feat` for a feature and `fix` for a bug fix. See the [Conventional Commits 1.0.0 specification](https://www.conventionalcommits.org/en/v1.0.0/).

```bash
git add -- src/search.ts tests/search.test.ts
git diff --cached
git diff --cached --check
git commit -m "fix(search): handle empty queries"
```

Other examples are `feat(search): add filters`, `refactor(search): extract query parsing`, and `docs: explain search filters`.

Mark a breaking change with `!` before the colon or a `BREAKING CHANGE:` footer. This example uses both and explains how callers should migrate.

```text
feat(search)!: return paginated results

BREAKING CHANGE: Read the result list from the items field of the response object.
```

## Merge locally

After verification and review, merge the task into its confirmed parent. When the Fit batch is ready and approved for integration, merge Fit into the version branch.

```bash
git switch "${version_branch}-fit"
git merge --no-ff fix/empty-search

git switch "$version_branch"
git merge --no-ff "${version_branch}-fit"
```

## Open a GitHub pull request

With approval to push and open the PR, publish the task branch and set the PR base to its parent. This example uses the GitHub CLI.

```bash
git push -u origin fix/empty-search
gh pr create --base "${version_branch}-fit" --head fix/empty-search \
  --title "fix(search): handle empty queries" --body-file pr-body.md
```

Example content for `pr-body.md`:

```markdown
## Summary
- Show an empty result for blank searches without calling the search service.
- Add coverage for blank and whitespace-only input.

## Verification
- Search tests passed, including the blank-query regression case.
- Type check passed.
```

Record only checks that actually ran. Verify the PR diff, base and head before merging. For a batch PR, set the base to the version branch and the head to the relevant Dev, Fit or Refactor branch.
