# Stackable agent notes

## Product & architecture docs

| Kind | Where |
| --- | --- |
| Glossary | [`CONTEXT.md`](./CONTEXT.md) |
| Architecture map | [`docs/architecture.md`](./docs/architecture.md) |
| ADRs | [`docs/adr/`](./docs/adr/) |
| Site Kits (agents) | [`docs/prd/site-kits.agents.md`](./docs/prd/site-kits.agents.md) |
| Site Kits (devs) | [`docs/prd/site-kits.md`](./docs/prd/site-kits.md) |
| Site Kit import contract | [`docs/prd/site-kits.CONTRACT.md`](./docs/prd/site-kits.CONTRACT.md) |
| Start Stackable theme (sibling) | `../Start-Stackable/docs/prd/start-stackable.agents.md` (plan / check in that repo) |
| E2E harness | [`e2e/readme.md`](./e2e/readme.md) |
| Release roadmap | [GitHub Project #2](https://github.com/orgs/gambitph/projects/2/views/1) |
| Free / premium repos | [`.cursor/rules/project-repos.mdc`](./.cursor/rules/project-repos.mdc) |
| Issue labels / triage | [`.cursor/rules/issue-labels.mdc`](./.cursor/rules/issue-labels.mdc), [`.cursor/rules/issue-triage.mdc`](./.cursor/rules/issue-triage.mdc) |

Product PRDs and colocated `CONTRACT.md` files live under `docs/prd/` (and premium under `pro__premium_only/docs/prd/`).
Load [`docs/prd/site-kits.agents.md`](./docs/prd/site-kits.agents.md) before changing Site Kit catalog, import, or kit e2e.

When code and docs disagree: **ADR / contract / PRD win** when they exist (WordPress.org / Plugin Check constraints still apply to free packaging).
How-it-works maps (colocated `*.md`, notes like `src/dynamic-breakpoints.md`) describe current machinery only - they must not invent product law.

Changing a deep-module **interface** requires updating the matching docs and tests in the same change.

## General guidelines

- Write user-facing replies for a beginner to intermediate developer.
  Use plain words, explain a term the first time it appears, and keep the real file names, functions, and steps so the explanation stays accurate.
- Never use the em dash "—". Use plain dash "-" instead, but if applicable, just use a comma.
- When writing commit messages, NEVER auto-add your agent name as co-author.
- Never manually modify CHANGELOG.md files or any files that are marked as auto-generated.
- When writing or substantially editing long Markdown files, put each full sentence on its own line.
  Preserve normal Markdown structure, but avoid wrapping multiple sentences onto one physical line.
- When making technical decisions, do not give much weight to development cost.
  Instead, prefer quality, simplicity, robustness, scalability, and long term maintainability.
- When doing bug fixes, first reproduce the bug in an E2E setting (as closely aligned with what the user sees as possible), then lock it in with a fast local Jest or PHPUnit test that fails before the fix and passes after it.
  For non-bug changes, still write a fast local test before editing code to lock in existing correct behavior and rerun it after the change.
  Do not commit those local tests blindly: only commit a test if it adds lasting coverage for the plugin's working condition in its current state and is not already covered by a broader test, since our CI capacity is limited and the test suite must stay fast and efficient.
- When end-to-end testing a product, be picky about the UI you see and be obsessed with pixel perfection.
  If something clearly looks off, even if it is not directly related to what you are doing, try to get it fixed along the way.
- Apply that same high standard to engineering excellence: lint, test failures, and test flakiness.
  If you see one, even if it is not caused by what you are working on right now, still get it fixed.
  Put that fix in its own commit or PR (see One purpose per PR below).

## Engineering principles

Apply these when fixing bugs, building features, and reviewing.

1. **Never break existing sites.**
   Old saved blocks must still open without invalid-block errors.
   When attributes or saved markup change, add a deprecation (an old `save` plus a migrate step) so Gutenberg can upgrade the block in place.
   Any change in behavior for existing users goes behind a setting that is off for existing sites and on for new installs, except security fixes such as capability checks, which apply everywhere.

2. **Check security at every entry point.**
   Every REST route, AJAX handler, and query needs a capability check (what that WordPress user is allowed to do), including per post type.
   Do not let Contributors read private post types such as WooCommerce coupons.
   Sanitize input and escape output ([`.cursor/rules/wordpress-plugin-check.mdc`](.cursor/rules/wordpress-plugin-check.mdc), skills `wp-plugin-development` and `wp-rest-api`).

3. **Fix the cause, then look for the same bug elsewhere.**
   Fix the code that produces the bug, not only the symptom the user saw.
   Search sibling blocks, shared helpers, and premium (`pro__premium_only/`, when present) for the same pattern before calling the work done.
   That sibling search is the same habit as [anti-slop](.cursor/rules/anti-slop.mdc) "Before you paste", applied to fixes.

4. **Free and Premium move together.**
   If a change touches a free seam that premium extends (filters, block attributes, REST routes, shared helpers), check premium in the same change.
   Open the matching premium PR in [bfintal/Stackable-Premium](https://github.com/bfintal/Stackable-Premium).
   Keep premium logic out of the free tree ([`.cursor/rules/project-repos.mdc`](.cursor/rules/project-repos.mdc)).

5. **Keep code that runs everywhere cheap.**
   Code that runs for every block or every page load (editor filters, block recovery, frontend scripts, PHP hooks on every request) must stay light.
   Load nothing new on the frontend unless the block or feature is actually used.
   For where frontend scripts belong, see [anti-slop](.cursor/rules/anti-slop.mdc).

6. **Handle bad or old data safely.**
   Missing attributes, old formats, wrong types, and unexpected values should fall back to a safe default.
   They must not produce a blank screen, a PHP fatal, or a broken block.

7. **One purpose per PR.**
   Drive-by fixes (lint, flaky tests, visual glitches) are still required when you see them (General guidelines above).
   Put each one in its own commit or PR so review and revert stay simple.

## Coding standards (agents)

Maintainability / anti-slop (deepen seams, no phantom settings or freemium leaks): [`.cursor/rules/anti-slop.mdc`](./.cursor/rules/anti-slop.mdc) - always-on Cursor rule.

JavaScript / React surfaces (plain `.js`, editor React, frontend view scripts): [`.cursor/rules/javascript-react.mdc`](./.cursor/rules/javascript-react.mdc).

WordPress.org / Plugin Check for free builds: [`.cursor/rules/wordpress-plugin-check.mdc`](./.cursor/rules/wordpress-plugin-check.mdc).

Code quality, comments, and tests (smallest fix, DRY, no AI slop, why-not-what comments, local test-first, what to commit): [`.cursor/rules/coding-and-testing.mdc`](./.cursor/rules/coding-and-testing.mdc) - always-on Cursor rule.

Editor performance (InspectorGate, memoized InspectorControls, cheap store reads): [`.cursor/rules/editor-performance.mdc`](./.cursor/rules/editor-performance.mdc) - always-on Cursor rule.

Frontend performance (per-block CSS, conditional scripts, cheap frontend PHP): [`.cursor/rules/frontend-performance.mdc`](./.cursor/rules/frontend-performance.mdc) - always-on Cursor rule.

## Agent skills

Project skills live under [`.cursor/skills/`](./.cursor/skills/). Prefer the WordPress plugin, block-development, directory-guidelines, REST, and performance skills for Stackable work.
React composition / best-practice skills apply mainly to block editor and admin UI under `src/`.

Stackable-specific skills: `add-changelog`, `write-news-article`, `review-release`.

### Issue tracker

GitHub Issues on this repo (`gambitph/Stackable`) via the `gh` CLI.
Roadmap / version targeting: [org project #2](https://github.com/orgs/gambitph/projects/2/views/1).
Do not apply GitHub changes (close, comment, relabel) during issue triage without user sign-off - see `issue-triage` rule.

### Testing

- Local test-first workflow and committed-test policy: [`.cursor/rules/coding-and-testing.mdc`](./.cursor/rules/coding-and-testing.mdc).
  Write local tests before changing code and rerun them after.
  Commit only fast tests that keep the plugin in working condition, not tests that only verify the current PR.
- Unit / Jest: `npm run test:unit` (wp-scripts / `@wordpress/jest-preset-default`). Watch: `npm run test:unit:watch`.
  Premium: `cd pro__premium_only && npm run test:unit` when `pro__premium_only/` is present.
- PHP unit: `composer test` (PHPUnit 9 + Brain Monkey, no Docker / wp-env). Premium: `composer test:php:premium` when `pro__premium_only/` is present.
- PHP compatibility: `composer phpcompat` (PHPCompatibilityWP; floor from `readme.txt` `Requires PHP`).
  Premium PHP: `composer phpcompat:premium` when `pro__premium_only/` is present.
- Playwright e2e (WordPress Playground, no Docker): see [`e2e/readme.md`](./e2e/readme.md)
  (`npm run build:e2e` then `npm run test:e2e` / `npm run test:debug`).
  Premium: `npm run build:e2e:premium` then `npm run test:e2e:premium` with
  `pro__premium_only/` present.
- Lint: `npm run lint` / `lint-js` / `lint-css` as appropriate for touched files.

### Quality gate

Local review (incl. anti-slop) → test → document → lint before commit / after substantive or AI-generated changes.
Skill: `.cursor/skills/ensure-quality/` (project-agnostic; loads this repo's anti-slop rules via discovery).

## Free / premium

Agent workflow files (`AGENTS.md`, `.cursor/rules/`, `.cursor/skills/`) live in the **free** repo root so they apply to main plugin work and premium work checked out under `pro__premium_only/`.

- Premium feature code belongs only under `pro__premium_only/`.
- Gate-load with `STACKABLE_BUILD === 'premium'` and Freemius premium checks.
- Free package must not include `pro__premium_only/` and must stay Plugin Check clean.
