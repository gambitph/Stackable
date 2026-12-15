# Columns background

Columns is the container block.
A user inserts it, picks a layout, and sets a background color in the Inspector.
The published page paints that color.

Edition: free.
Map status: proven.

## Sub-features

- `columns-insert` inserts Columns from the block inserter and picks the `100` layout.
- `columns-background` sets Background on, then Background Color `#e11d48`, from the Style tab.
- `columns-save` stores the color in the post and reloads with no invalid-block warning.
- `columns-frontend` paints `rgb(225, 29, 72)` at desktop, tablet, and mobile.

## How to get to it (user POV)

- Open a new post.
- Open the block inserter and choose Columns.
- Choose the `100` layout (one column).
- Open the block Settings sidebar, Style tab, Background panel.

## Driving it with Playwright

Preconditions:

- Free Playground is healthy and `doctor.js` passed for this run.
- `window.stackable.isPro` is false.

- **Insert Columns.** Open the inserter, search `Columns`, and choose the Columns block, then the first layout (`100`). The canvas shows `stackable/columns`.
  Command: `node .cursor/skills/verify-stackable/scripts/drive.js columns`
- **Select the Columns block.** The drive selects the parent Columns block, not the inner column.
- **Set the background.** On the Style tab, turn on Background and set Background Color to `e11d48`.
  The stored attribute `blockBackgroundColor` is `#e11d48` and `hasBackground` is true.
- **Save and reload.** The saved post content contains `e11d48`.
  Reopening the post shows no "Attempt Block Recovery" and no "unexpected or invalid content".
- **Frontend.** The published block's computed background is `rgb(225, 29, 72)` at 1280×800, 800×1024, and 390×844.
- **Proof.** `verification-evidence/<timestamp>-free/columns/summary.json` has `"status": "pass"` and `values.viewports` all true.
  Open the png files only if status is `fail`.

## Gotchas

- The inner column is a different block.
  A background set while the column is selected does not prove the Columns block.
- The hex field takes six digits without `#`.
  The attribute value includes the hash.
- The variation picker blocks the inspector until a layout is chosen.
- Do not attach this drive to a Playground that was already listening on port 9420.
