# Block theme and theme.json

Stackable blocks inherit colors and sizes from the active block theme and theme.json.

Edition: free.

Map status: mapped.

## Sub-features

- `theme-inherit` a heading uses the theme font or color when the block has not set its own.

## How to get to it (user POV)

- Switch to a block theme such as Twenty Twenty-Five.
- Insert a Heading or Text block and leave typography unset.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Activate a bundled block theme through the themes REST route, insert a Heading from the inserter, and compare the published heading font to the theme preset.
Site editor coverage in the existing suite is `e2e/tests/site-editor.spec.ts`. Follow that path rather than inventing a second editor.

## Gotchas

- Playground's default theme may be a classic theme. The journey fails if no block theme can be activated.
