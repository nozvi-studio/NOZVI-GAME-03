# Contributing

## Branch structure (owner 2026-11-04, confirmed 2026-12-17)

```text
master                      release only
└── dev                     phase exits
    └── version/vX.Y        active version (see docs/STATUS.md)
        ├── feat/skin-fx
        ├── fix/empty-search
        ├── refactor/query-parser
        ├── docs/agent-setup
        └── chore/deps-audit
```

| Branch | Rule |
|---|---|
| Task (`feat/`, `fix/`, `refactor/`, `docs/`, `chore/`) | One task = one branch, created from the active version branch, merged back with `git merge --no-ff`. No PR. |
| `version/vX.Y` | Collects task merges. Merged into `dev` at a phase exit. |
| `dev` | Merged into `master` on release. |
| `master`, `dev` | Never branch from them and never commit to them directly. |

Local `main` is the old Ant Trail project: never use it. There are no intermediate `-dev` / `-fit` / `-refactor` branches. Look up the active version branch in [Status](docs/STATUS.md) and the release history in [Changelog](CHANGELOG.md). The same rule is in AGENTS.md §6.

## Start a task

Check the current branch and the worktree with `git status --short --branch`. Create the task branch from the active version branch; no confirmation is needed for this standard flow. Keep existing worktree changes out of the task commit.

```bash
version_branch='version/v0.4'   # exact name from docs/STATUS.md
git switch -c fix/empty-search "$version_branch"
```

## Commit the task

Run the full test suite and the typecheck first (`npm test`, then `npm run typecheck`). Stage the specific files for the task and review the staged diff. Add a line under `## [Unreleased]` in `CHANGELOG.md` in the same commit set.

Write English commit messages with an imperative summary. The header format is `type(scope): summary`, with an optional scope in parentheses. See the [Conventional Commits 1.0.0 specification](https://www.conventionalcommits.org/en/v1.0.0/).

```bash
git add -- src/search.ts tests/search.test.ts CHANGELOG.md
git diff --cached
git diff --cached --check
git commit -m "fix(search): handle empty queries"
```

Other examples are `feat(search): add filters`, `refactor(search): extract query parsing`, and `docs: explain search filters`. Mark a breaking change with `!` before the colon or a `BREAKING CHANGE:` footer.

## Merge locally

After verification and review, merge the task branch into the version branch.

```bash
git switch "$version_branch"
git merge --no-ff fix/empty-search
```

At a phase exit (owner decision), merge the version branch into `dev`; on release, merge `dev` into `master`.

## Pushing

Pushing needs the owner's explicit approval (AGENTS.md §8). Pull requests are not part of the normal flow; open one only when the owner asks for it.
