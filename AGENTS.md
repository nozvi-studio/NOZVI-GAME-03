# AGENTS.md — rules for AI agents
Ruleset version: 0.4.0

**Start of every session, in this order:** (1) `git fetch --all --prune`, `git status -sb`; if behind, `git pull --ff-only`. (2) `git branch -a --no-merged HEAD`: newer documents may wait on a branch. (3) Read `docs/STATUS.md`, then the routing table in `docs/README.md`; other docs only as it says. Never report open work from a clone that is behind, and do not rely on chat memory.

## 0. Language
Everything you write in the repository is **English**: docs, code comments, commits, changelogs, reports. The owner may talk to you in Vietnamese. Exceptions: player-facing localized strings and vendor identifiers.

## 1. Stack
- Phaser 3 + Matter.js, TypeScript (strict), Vite, Vitest; DOM / CSS menus; portrait. The Android app (Capacitor) is the product; the web build must not break. Exact versions: `package.json`.
- Commands: `npm install` · `npm run dev` · `npm test` · `npm run typecheck`. Windows flags and the phone build: STATUS.
- `prototype/` is a frozen reference.

## 2. Source of truth (which file wins; where code lives is in CODEMAP)
| Information | File |
|---|---|
| Product goal, scope | `docs/GDD.md` |
| Rules of one mechanic / one feature | `docs/specs/mechanics/`, `docs/specs/features/` |
| Tuning numbers / level maps | `config/balance.json` / `config/terrain.json` |
| Module boundaries | `docs/ARCHITECTURE.md` |
| Decisions and why | `docs/DECISIONS.md` |
| Test evidence | `docs/PLAYTEST.md`, `tests/` |

A rule or number lives in one place; other files link to it. If two sources conflict or one is missing, stop and ask.

## 2b. Reading and maps
1. Never read all of `src/` or `docs/`. Locate first (GitNexus for code; grep by ID such as `MEC-001` for docs and config), then open only the matching files or sections: about 8 before a plan. More is fine with a one-line reason.
2. `docs/CODEMAP.md`: search it for your module. DECISIONS: grep by topic. PLAYTEST: latest entry. CHANGELOG: `[Unreleased]`.
3. Module added, moved or removed: update CODEMAP. Doc added, renamed or dropped: update `docs/README.md`. Same commit set.
4. Put the requirement ID in test names and at the main implementing function.
5. Subagents only read or work in their own worktree; only the main agent merges.

## 2c. GitNexus (owner 2026-11-04, 2026-12-03)
Use it before any other search tool for code and blast radius (MCP `mcp__gitnexus__*` or `node .gitnexus/run.cjs`). Skip it only for docs / config work or when it returns nothing, and say so in one line. Workers follow the same rule, but never run `analyze`.

| Step | Use |
|---|---|
| Task start | `status`; if stale, `analyze` and wait |
| Design | `query` by concept; the spec lists the affected modules |
| Plan | `impact` on every symbol it changes; the plan has a "Blast radius" section |
| Brief a worker | put the `context` / `impact` results into the brief |
| Edit | `context` first; `impact` when a signature or exported behaviour changes |
| Debug | `query` / `trace` before reading files |
| Before commit / merge | `detect_changes` against the plan; one line in the report |
| Review | `impact` on the diff |
| After commit / merge | in the background: `node .gitnexus/run.cjs analyze --index-only --workers 2` |

Always pass `--index-only`; never commit `.gitnexus/`. If it is missing: `npx gitnexus analyze --index-only`.

## 3. Memory
- **End of every session:** update `docs/STATUS.md`: open work only, at most 60 lines; delete what is done.
- **Every change you commit:** a line under `## [Unreleased]` in `CHANGELOG.md`.
- **Non-obvious choice:** append to `docs/DECISIONS.md`.

## 4. Workflow (Superpowers, mandatory)
| Situation | Skill |
|---|---|
| New feature / unclear request | `brainstorming`: the owner approves the design before code |
| Approved design | `writing-plans` |
| Implementing | `executing-plans` or `subagent-driven-development`, with `test-driven-development` |
| Bug | `systematic-debugging`: root cause before fix |
| Before saying "done" | `verification-before-completion` |
| Branch finished | `requesting-code-review`, then `finishing-a-development-branch` |

- **UI change:** the owner approves a mockup by eye before any code.
- Trivial changes (one number, a typo) may skip design and plan. Without Superpowers: tell the owner and wait for approval to do the same steps by hand.

## 5. Scope
- Build only what is under "Now" in STATUS or what the owner asks for. Other ideas go to the GDD "Parking lot".
- Approved gameplay rules never change silently: propose, show the impact, get the owner's approval, then change code and docs together.

## 6. Code and branches
- **Before writing code, read "Code rules" in [CONTRIBUTING.md](CONTRIBUTING.md)** (layers, size, names); tests check part of them. Game rules are pure code without Phaser; no magic numbers.
- **Branches:** `master` ← `dev` ← `version/vX.Y` ← task branch (`feat/`, `fix/`, `refactor/`, `docs/`, `chore/`). One task = one branch from the current version branch, merged back with `git merge --no-ff`, no PR. Version into `dev` at a phase exit, `dev` into `master` on release. Never commit to `master` or `dev` directly; never use a local `main` (old project).
- Conventional Commits. New dependency: one-line reason in DECISIONS.
- Never commit secrets (keys, tokens, signing files). Public client IDs may go into config after review.

## 6b. Tests (owner 2026-11-04)
- While working: only the tests of what you touched, e.g. `npx vitest run <path>`, plus typecheck when types changed.
- Before a commit or merge: the full suite, then the typecheck; both must pass. `npm run test:fuzz` only when a plan or phase exit asks for it.

## 7. Definition of done
- [ ] Tests and typecheck pass; the game starts without console errors
- [ ] Behavior matches the spec, or the spec changed with the owner's approval
- [ ] STATUS, CHANGELOG and the maps are updated
- [ ] **No temporary files left (owner 2026-12-24):** keep them in `tmp/<branch>/` or outside the repo; move what must last; delete what this task made, stop its servers, and say so. Never delete older or unknown files without asking. Details: `docs/POST-PROJECT-IMPROVEMENTS.md`, "Clean up after every task". Workers too.

## 8. Ask the owner first
Pushing any branch, installing dependencies, editing `AGENTS.md`, `CLAUDE.md`, `.claude/` or `.github/`. `.claude/settings.json` does not catch every case, so ask yourself. Never read or print `.env` files.
