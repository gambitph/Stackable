# Hover styles

A block can set a hover color or effect from the Inspector.

Edition: free.

Map status: mapped.

## Sub-features

- `hover-color` the hover state uses the color chosen in the Inspector.

## How to get to it (user POV)

- Select a Button or Columns block.
- Open the Style tab and switch the state control to Hover.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
The hover state toggle is the control labeled Hover, in the same color popover the Columns journey uses.
On the published page, hover the block and read the computed color. A normal-state color is not the hover proof.

## Gotchas

- The Normal State button is easy to click by mistake. It is a hover-state toggle, not the color swatch.
