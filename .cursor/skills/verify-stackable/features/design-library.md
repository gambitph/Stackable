# Design Library

The Design Library inserts a ready-made pattern into the post.
Free mode can insert a free pattern.
The full library's premium patterns are not part of this file.

Edition: free.
Map status: proven.

## Sub-features

- `library-open` the toolbar button opens the Design Library modal.
- `library-free` the plan filter can show free designs only.
- `library-insert` a selected free pattern becomes Stackable blocks in the post.
- `library-frontend` those blocks render on the published page.

## How to get to it (user POV)

- Open a new post.
- Click the Design Library button in the editor toolbar (`.ugb-insert-library-button`).
- Filter to Free when that menu is shown.
- Select a pattern and click the add button in the modal footer.

## Driving it with Playwright

Preconditions:

- Free Playground is healthy and `doctor.js` passed for this run.
- The e2e mu-plugin is mounted, so library HTTP is answered with the local design fixtures instead of the live CDN.

- **Open.** Click `.ugb-insert-library-button` and wait until `.ugb-modal-design-library__designs` has no top-level spinner.
  Command: `node .cursor/skills/verify-stackable/scripts/drive.js design-library`
- **Filter.** If the plan button is visible, choose Free in `.stk-design-library__plan-dropdown`.
- **Insert.** Click `.ugb-design-library-item:not(.ugb--is-premium)` first, then `.ugb-modal-design-library__add-multi`.
  The modal closes and the canvas has `[data-type^="stackable/"]`.
- **Save and reload.** Saved content contains `wp:stackable/`.
  Reopening shows no invalid-block warning.
- **Frontend.** The inserted block is visible at 1280×800, 800×1024, and 390×844.
- **Proof.** `summary.json` records the design label, the inserted block name, and `savedContainsStackableBlock`.

## Gotchas

- The library request is mocked by `e2e/config/stackable-e2e-mu-plugin.php`.
  A pass proves insert against that fixture, not the live wpstackable.com catalog.
- A premium-badged card is not a free insert.
- The variation picker inside an inserted pattern is already chosen by the pattern.
- UI Kits are a different, unconfirmed item.
  See `ui-kits.md`.
