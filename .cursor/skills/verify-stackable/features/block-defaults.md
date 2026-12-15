# Save block defaults

A user can save the current block settings as the default for new blocks of that type.

Edition: free.

Map status: mapped.

## Sub-features

- `save-default` a new block of the same type opens with the saved settings.

## How to get to it (user POV)

- Select a Stackable block that has been styled.
- Open the block toolbar or the Stackable settings action that says the default will be saved.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Style a block in the Inspector, save it as the default, insert a second block of the same type from the inserter, and read the second block's attributes as evidence.
Reset the default afterward so later journeys on the same Playground are not affected.

## Gotchas

- The saved default is site data. Leaving it set makes the next journey look styled when it is not.
