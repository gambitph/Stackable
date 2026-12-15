# Tabs

Tab labels that switch panels.

A user inserts it from the block inserter, picks a layout when the picker is shown, and the published page renders that block.

Edition: free.

Map status: mapped.

## Sub-features

- `tabs-insert` inserts the block from the inserter.
- `tabs-save` saves the post and reloads it with no invalid-block warning.
- `tabs-frontend` shows the block on the published page at desktop, tablet, and mobile.
- `tabs-interact` a click on a tab label selects that panel.

## How to get to it (user POV)

- Open a new post.
- Open the block inserter and search `Tabs`.
- Choose that block, then the first layout if a layout picker is open.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Insert it with the inserter item `.editor-block-list-item-stackable-tabs` after searching `Tabs`.
The canvas block name is `stackable/tabs`.
Read attributes with `editor.getBlockAttributes()` only as evidence.
Save, reopen the post, and fail the journey if Gutenberg shows "Attempt Block Recovery" or "unexpected or invalid content".
Publish and check the block at 1280×800, 800×1024, and 390×844.
On the published page, `.stk-block-tabs [role="tab"]` switches panels. The clicked tab has `aria-selected="true"`.

## Gotchas

- The variation picker blocks the inspector until a layout is chosen.
- Child-only blocks (an inner column, a tab label, an icon list item) are not separate inserter items.
- Do not attach the drive to a Playground this run did not start.
