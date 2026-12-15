# Existing content

Posts saved with an older Stackable export still open in the editor.
The fixture is `e2e/config/post-content.txt`.

Edition: free.
Map status: proven.

## Sub-features

- `existing-open` the editor shows the saved Stackable blocks.
- `existing-valid` Gutenberg does not offer block recovery.
- `existing-frontend` the hero heading stays white, about 40px on tablet, and about 34px on mobile.

## How to get to it (user POV)

- The post already exists.
  Nobody inserts these blocks during the check.
- Open the post in the editor.
- View the published page.

## Driving it with Playwright

Preconditions:

- Free Playground is healthy and `doctor.js` passed for this run.

- **Seed.** Create the post through the WordPress posts REST route with the fixture HTML and status `publish`.
  That is the saved content a visitor would open, not an editor-store write.
  Command: `node .cursor/skills/verify-stackable/scripts/drive.js existing-content`
- **Editor.** `admin.editPost` shows `[data-type^="stackable/"]` and `assertNoBlockRecovery` passes.
  Reload the editor and check recovery again.
- **Frontend.** `[data-block-id="7e0e886"]` reads "Powerful but Lightweight Custom Blocks".
  Its color is `rgb(255, 255, 255)`.
  Tablet font size is within 1px of 40px.
  Mobile font size is within 1px of 34px and smaller than the tablet size.
- **Proof.** `summary.json` records the block count, the color, and both font sizes.

## Gotchas

- The mobile used value can be a fraction such as `34.3827px` even though the saved CSS says `34px`.
  Compare within 1px.
- The fixture is long.
  The heading id `7e0e886` is the stable node for the color and size checks.
- Do not insert a new hero and call it this feature.
