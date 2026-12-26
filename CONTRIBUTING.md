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

## Code rules (owner 2026-12-24)
They hold for new code and for every file you split or rewrite. Do not reformat a file only to follow them.

| Topic | Rule | Checked by |
|---|---|---|
| Layers | Imports only point down: `game` -> `session` -> `meta`, `core`; only `main.ts` imports scenes; no import cycles | `tests/architecture/layers.test.ts`, `tests/boundary.test.ts` |
| Config | Rules and economy numbers belong to `src/core/balance.ts`, presentation numbers to `src/game/config/`; no magic numbers in code | `tests/architecture/config.test.ts` |
| Size | A file has at most 300 lines (aim for 250), a function about 60, a line 140 columns, one statement per line | `tests/architecture/codeRules.test.ts` (files, columns) |
| Files | `camelCase.ts`; `PascalCase.ts` when the file holds one class | `codeRules.test.ts` |
| Names | Types and classes `PascalCase`, functions and variables `camelCase`, constants `UPPER_SNAKE`, config keys `camelCase` with the unit last (`warnMs`, `sizePx`) | review |
| Suffixes | `*Model` pure state, `*View` pure screen data or the owner of what is drawn, `*Screen` DOM, `*Layer` board drawing, `*Scene` Phaser | review |
| Rules, economy, view models | Pure functions over plain data. Variants (hazards, skills): one interface, one object per variant, one registry | review |
| Screens, scenes, overlays | Small parts put together by composition, each with one owner for its objects, listeners and timers and a `destroy` / dispose that is safe to call twice. Inheritance only from `Phaser.Scene` | contract tests |
| Per frame | No new allocations, closures or snapshots in code that runs every frame | review |
| Leftovers | A replaced screen, text, style, token or test goes in the same change; unused declarations fail the typecheck | `npm run typecheck`, `publicFiles`, `tokenGuard` |
| Comments | Requirement ID at the implementing function; say why, not what | review |

The lists in `codeRules.test.ts` hold what does not follow the rules yet. They may only get shorter.

## Merge locally

After verification and review, merge the task branch into the version branch.

```bash
git switch "$version_branch"
git merge --no-ff fix/empty-search
```

At a phase exit (owner decision), merge the version branch into `dev`; on release, merge `dev` into `master`.

## Pushing

Pushing needs the owner's explicit approval (AGENTS.md §8). Pull requests are not part of the normal flow; open one only when the owner asks for it.
