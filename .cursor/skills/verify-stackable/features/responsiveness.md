# Responsive editing

The editor can preview tablet and mobile, and a block can use different spacing or visibility per device.

Edition: free.

Map status: mapped.

## Sub-features

- `device-preview` switches the editor canvas to tablet or mobile.
- `per-device` a value set on tablet or mobile is the one the published page uses at that width.
- `hide-device` a block can be hidden on one device.

## How to get to it (user POV)

- Select a Stackable block.
- Use the editor's tablet or mobile preview, then change a spacing control.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
The device preview classes live in `src/plugins/editor-device-preview-class`.
Change the control in the Inspector while the preview is tablet or mobile. Do not write the responsive attribute through the editor store.
On the published page, 800×1024 is tablet (Stackable tablet styles start below 1024px) and 390×844 is mobile (below 768px).

## Gotchas

- A desktop value that also happens to match is not proof of the tablet rule. Compare the three widths.
