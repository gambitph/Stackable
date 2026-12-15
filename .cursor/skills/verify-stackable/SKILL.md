---
name: verify-stackable
description: >-
  Drive the Stackable free WordPress block editor in WP Playground and prove a
  free feature with editor, saved markup, and frontend evidence. Use when
  verifying Stackable blocks, the editor, or the published page. If
  pro__premium_only/ exists, also load
  pro__premium_only/.cursor/skills/verify-stackable-premium/.
---

# Verify Stackable (free)

Prove a free Stackable feature by launching a disposable WordPress Playground, driving the block editor the way a user would, and saving evidence.

If pro__premium_only/ exists, also load pro__premium_only/.cursor/skills/verify-stackable-premium/.

The surface is the WordPress block editor and the published page.
The free plugin is this repo.
Premium code is a separate checkout and is not described here.

## Launch

From the free repo root:

```bash
node .cursor/skills/verify-stackable/scripts/launch.js
```

That command runs `npm run build:e2e`, then starts `@wp-playground/cli server` with the same mounts, blueprint, PHP, and WordPress defaults as `playwright.config.js`.
The server is started through the CLI's node entry so the recorded pid is the server process.
The default port scan starts at `9420`.
Set `WP_PORT` to force a port.
If that port is already taken, launch fails instead of attaching to it.
Each run writes `verification-evidence/<timestamp>-free/run.json` and `verification-evidence/current-free.json`.

Ready means all of these are true:

- The blueprint admin is logged in (`post-new.php` does not redirect to `wp-login.php`).
- `stackable/columns` is a registered block.
- `window.stackable.isPro` is false and `STACKABLE_BUILD` in `plugin.php` is `free`.
- The editor load produced no console errors.
- The page text does not contain a license secret.

Launch prints `VERIFY launch free pass` with the port, pid, and evidence directory.
Teardown is `cleanup.js` below.
Do not kill a Playground by process name.

## Doctor

Run this first whenever a drive looks wrong:

```bash
node .cursor/skills/verify-stackable/scripts/doctor.js
```

Doctor is read-only.
It checks that this run's pid owns the port, built `dist/` js and css are newer than the newest file under `src/` and under `pro__premium_only/src/` when that directory exists, and a fresh `post-new.php` load is logged in with Columns registered, `isPro` false, and no console errors.
Playground snapshots the plugin when the server starts.
A later edition build can rewrite `plugin.php` on disk without changing this server, so doctor reads the mode from the running editor.
It writes `doctor.json` in the run directory and prints `VERIFY doctor free pass` or `fail`.
It does not save the post.

## Drive

Feature recipes live in `features/`.
Read `features/README.md` before a journey, then follow that feature's file.

```bash
node .cursor/skills/verify-stackable/scripts/drive.js <feature-id>
```

The drive uses Playwright with `e2e/test-utils/` (`ExtendedEditor`, `requestUtils`, `stackable`, `assertNoBlockRecovery`, `publishAndVisitFrontend`).
Style changes go through Inspector controls.
`editor.getBlockAttributes()` is evidence only.
Do not call `updateBlockAttributes` or otherwise write attributes through the editor store.
Block insertion for the Columns journey uses the block inserter.
Selecting the Columns block may use `stackable.selectBlockByName`, which only selects.

The Playwright config for a drive does not boot Playground, and it turns traces, video, and screenshots off.
Evidence screenshots are taken by the drive script.

Open screenshots only when `summary.json` has `"status": "fail"`.
A passing run is judged from `summary.json` and the saved post content.

## Evidence

Each feature writes `verification-evidence/<timestamp>-free/<feature>/`:

1. `editor.png` and `attributes.json`.
2. `post-content.html`, then a reload of the editor with no invalid-block warning (Gutenberg recovery UI only).
3. `frontend-desktop.png`, `frontend-tablet.png`, `frontend-mobile.png`, and `computed-css.json`.
   Desktop is 1280×800, tablet is 800×1024, mobile is 390×844.
   Stackable's tablet styles start below 1024px and mobile styles start below 768px.
4. The side effect named in the feature file.

`summary.json` has `status` (`pass` or `fail`) and `values`.
`drive.js` prints `VERIFY summary free <feature> pass|fail` and the `values` object.
Do not print, log, or screenshot a license value.
Pages whose text contains a license-shaped secret are not captured.

Performance claims are not driven in the browser.
Point them at `npm run test:perf`.

## Cleanup

```bash
node .cursor/skills/verify-stackable/scripts/cleanup.js
```

Cleanup sends `SIGTERM` to the pid in `current-free.json`, then `SIGKILL` only if that same process is still listening.
If the port belongs to another process, cleanup exits without killing anything.
It writes `cleanup.json` and leaves the evidence directory in place.
After cleanup, `ready.json` and any `summary.json` must still exist, and nothing this run started may still be listening.

## CI

Verification runs on the free repo's GitHub Actions (`gambitph/Stackable`), not on the premium repo's workflows.

Free jobs may upload artifacts the way `.github/workflows/e2e-tests.yml` uploads the free build: the free zip for QA, plus free reports and screenshots.

Premium jobs, when `pro__premium_only/` is checked out inside this repo, must:

- Not run on fork pull requests (`github.event.pull_request.head.repo.fork` must be false).
- Not upload any artifact. No traces, videos, screenshots, HTML reports, or Premium zips. Do not add an `upload-artifact` step.
- Not cache the Premium build. `actions/setup-node` on that job has no `cache` input.
- Use Playwright's list reporter only.
- Print only pass or fail and the `summary.json` values (`print-summary.js`).

Put those limits in the job definition.
Do not rely on a later cleanup step to delete artifacts that were already uploaded.

## Helpers

| Command | What it does |
| --- | --- |
| `node .cursor/skills/verify-stackable/scripts/launch.js` | Build free assets and start Playground. |
| `node .cursor/skills/verify-stackable/scripts/doctor.js` | Read-only health check. |
| `node .cursor/skills/verify-stackable/scripts/drive.js <feature-id>` | Run `drives/<feature-id>.spec.ts` and print `summary.json`. |
| `node .cursor/skills/verify-stackable/scripts/print-summary.js <feature-id> free` | Print one summary. |
| `node .cursor/skills/verify-stackable/scripts/cleanup.js` | Stop this run's server. Evidence stays. |
