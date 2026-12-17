# Upgrade visual check (`e2e/upgrade`)

This check answers one question before a release: **does updating Stackable from the last
released version to the new version change how existing sites look?**

It builds a throwaway WordPress site on your computer, installs the **old** version, and creates
realistic content in the old version's editor (many styled blocks, the Design System, color
schemes, designs from the Design Library). Then it takes screenshots of the editor, the frontend,
sidebars, modals and settings pages. Next it replaces the plugin files with the **new** version,
exactly like the WordPress updater does, takes the same screenshots again, and compares each pair
pixel by pixel. At the end you read one `REPORT.md` and only look at the pictures that differ.

It is a **manual release check**. It is not part of the normal test suites or CI, and nothing runs
it automatically, so it adds no CI time. Run it by hand before a release.

## What you need

- Node 18 or newer, and `npm install` once inside this folder (installs `pixelmatch`, `pngjs` and `playwright-core` here only).
- PHP 8.x command line with SQLite support (`pdo_sqlite`). If `php` is not PHP, set `PHP_BIN`, for example `PHP_BIN=php8.4`.
- WP-CLI (`wp` phar). Set `WP_CLI_PHAR` if it is not at `~/.local/bin/wp`.
- Google Chrome. Set `CHROME_PATH` if it is not at `/usr/bin/google-chrome`.
- A WordPress folder that uses the SQLite drop-in (`wp-content/db.php` plus the
  `sqlite-database-integration` plugin). The check copies it; your folder is not changed.
- The two plugin zips to compare: the old release and the new build (production builds).
- For Premium with a license: put the license key in an environment variable. The check reads it
  inside PHP and never prints it or puts it on a command line.

## Quick start

```
cd e2e/upgrade
npm install

# Fast first look (a few minutes): only the pages, editor + frontend.
PHP_BIN=php8.4 node run.js all --quick \
  --work=./work --wp=/path/to/wordpress-sqlite --port=8994 \
  --old=/path/to/stackable-3.21.0.zip --new=/path/to/stackable-next.zip \
  --folder=stackable-ultimate-gutenberg-blocks

# Full check (all sidebars, modals, admin pages, compatibility options).
PHP_BIN=php8.4 node run.js all \
  --work=./work --wp=/path/to/wordpress-sqlite --port=8994 \
  --old=/path/to/stackable-premium-old.zip --new=/path/to/stackable-premium-new.zip \
  --license-env=STACKABLE_FS_TEST_LICENSE
```

Free builds live in the folder `stackable-ultimate-gutenberg-blocks`, so pass
`--folder=stackable-ultimate-gutenberg-blocks` for Free. Premium uses the default folder name.
For Premium without a license you can pass `--mock-premium` (works for 3.21.0 and newer builds).

Then open `<work>/REPORT.md`.

## Options

| Option | What it does |
|---|---|
| `--work=DIR` | Where the site, screenshots and report go (default `./work`). Keep it out of git. |
| `--wp=DIR` | WordPress folder with the SQLite drop-in (copied, not changed). |
| `--old=ZIP --new=ZIP` | The old and new plugin zips. |
| `--folder=NAME` | Plugin folder name (default Premium folder name). |
| `--port=N` | Port for the throwaway site (default 8994). Use a free port; the check refuses a port that serves another site. |
| `--license-env=NAME` | Name of the environment variable that holds a Premium license key. |
| `--quick` | Only the `pages` part, and skips the compatibility option runs and the fresh-install comparison. |
| `--parts=LIST` | Capture only some parts: `pages`, `responsive`, `surfaces`, `admin`, `site`, `dsflash`. Example: `--parts=pages,surfaces`. |
| `--editor-only` | Skip all frontend screenshots. |
| `--compat=none` | Skip the compatibility option runs. |
| `--noise` | Also screenshot the old version a second time (`old2`) to see which differences are just noise (remote images, timers). Off by default because it doubles the old-version capture. |
| `--reuse-snapshot` | With `all`: reuse the saved seeded old-version site instead of setup + seed. |

## Steps

You can run everything with `all`, or one step at a time:

| Step | What it does |
|---|---|
| `setup` | Copies WordPress, installs it, installs and activates the OLD zip, activates the license if asked, imports the Design System. |
| `seed` | Creates the test pages in the old editor and saves a snapshot of the seeded site. |
| `capture --label=old` | Screenshots everything on the old version. |
| `upgrade` | Swaps in the NEW zip, loads the site once so upgrade hooks run, records settings. |
| `capture --label=new` | Screenshots everything on the new version. |
| `compare` | Pixel diff of old vs new (and old vs old2 if `--noise` was used). |
| `compat` | Flips each compatibility option, screenshots the pages, compares, restores the option. `--only=key1,key2` limits it. |
| `defaults` | Fresh install of the new zip on a second site (next port) to compare default settings. |
| `report` | Writes `REPORT.md`. |
| `snapshot` / `restore` | Save or restore the seeded old-version site. |

## Running it again quickly

After the first `seed`, the seeded old-version site is saved in `<work>/snapshot-seeded/`
(database, uploads, old plugin files and the page list). To test another new build against the
same old content, skip setup and seeding:

```
node run.js all --reuse-snapshot --work=./work --wp=/path/to/wordpress-sqlite \
  --old=/path/to/old.zip --new=/path/to/another-new.zip
```

The snapshot does not include screenshots. The `old` screenshots are taken again so they always
match the old version in the snapshot.

## Where the time goes

Every step prints how long it took (`timings:` line) and appends it to `<work>/timings.json`.
Each capture also prints seconds per part. Use these to see what is slow.

## Output (inside `--work`)

- `REPORT.md`: pass/diff counts, every shot that differs, settings changes, seed and capture errors, coverage list.
- `diff-old-new/` and `diff-*-compat-*`: `summary.md`, `summary.json`, and for each differing
  shot `<name>.crop.png` (old | new, changed rows only) and `<name>.side.png` (old | new | diff).
- `old/`, `new/`, `compat-*/`: screenshots and `capture-report.json` (invalid or missing blocks, console errors).
- `timings.json`: how long each step took.

Do not commit `work/`, screenshots or reports.

## What it covers

- **Content**: a real wpstackable.com style page (`e2e/config/post-content.txt`), the design
  system, color scheme, accordion, tabs, carousel and columns fixtures from `e2e/perf/fixtures/`,
  every top-level Stackable block styled with backgrounds, borders, shadows, typography, hover and
  tablet/mobile values, the same blocks with color schemes, global colors and Global Block Styles,
  and designs inserted through the Design Library.
- **Pages**: editor and frontend, block validation errors, console errors; tablet and mobile editor
  previews and 768/375 px frontend for 3 pages; frontend hover.
- **Editor UI**: Design System sidebar and each panel, inspector tabs for 6 blocks, block toolbar
  and Options menu, icon picker, Design Library tabs, inserter, guided tour, site editor.
- **Admin**: every Stackable wp-admin page and Settings tab, dashboard and plugins list.
- **Settings**: all `stackable_*` options before and after, upgraded vs fresh install.
- **Compatibility options**: each option flipped and compared (list in `lib/config.js`).

## Things to watch

- Give every run its own `--port`. `setup` stops if the port already serves a different site.
- After swapping plugin files the PHP server is restarted, because old workers can keep serving old files.
- Check `admin-plugins.png` in `old/` and `new/` to see which version was really screenshotted.
- Some differences are noise: remote images or videos that load differently. Re-run with `--noise` to see the noise level.
- Timings depend on how busy the computer is.

## Adding things

- New blocks are picked up automatically (every registered top-level block is inserted).
- New compatibility options: add them to `COMPAT_OPTIONS` in `lib/config.js`.
- New sidebar or modal: add it to `captureSurfaces()` in `capture.js` and to `SURFACES`.
