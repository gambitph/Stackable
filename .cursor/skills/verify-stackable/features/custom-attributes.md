# Custom attributes

A block can add HTML attributes, including data attributes, from the Advanced tab.

Edition: free.

Map status: mapped.

## Sub-features

- `data-attribute` the published element has the attribute the user added.

## How to get to it (user POV)

- Select a Stackable block.
- Open the Advanced tab and the Custom Attributes control.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Add a `data-*` name and value in the Inspector.
The published element's attribute is the side effect. The saved block comment should contain the same pair.

## Gotchas

- An attribute written only in the editor store is not this feature. Use the Inspector field.
