# Gradient background

A block background can be a gradient picked in the color popover.

Edition: free.

Map status: mapped.

## Sub-features

- `gradient` the published background is the gradient from the Inspector.

## How to get to it (user POV)

- Select Columns.
- Open Style, turn on Background, and choose a gradient in the color popover.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Use the same Background panel as the Columns journey (`.ugb-block-background-panel`).
The color swatch is `.stk-color-palette-control .block-editor-panel-color-gradient-settings__dropdown`.
The published computed background-image is the side effect.

## Gotchas

- The panel body stays in the DOM while closed. Open it until the panel has class `is-opened` before clicking the swatch.
