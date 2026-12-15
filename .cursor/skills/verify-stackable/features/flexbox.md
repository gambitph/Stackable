# Flexbox controls

Columns and similar blocks can change direction, wrap, and alignment.

Edition: free.

Map status: mapped.

## Sub-features

- `flex-direction` the published row uses the direction set in the Inspector.

## How to get to it (user POV)

- Insert Columns.
- Open the Layout tab and change a flex or content-align control.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Content alignment is implemented in `src/plugins/content-align`.
Set the control in the Inspector and read the published element's computed `flex-direction` or `justify-content`.

## Gotchas

- The inner column is a different block. Select the parent Columns block.
