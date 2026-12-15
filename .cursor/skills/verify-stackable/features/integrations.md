# Integrations

The readme lists WPML, Weglot, Blocksy, Toolset, Font Awesome, and Google Fonts.

Edition: free.

Map status: mixed. See Gotchas.

## Sub-features

- `google-fonts` a font chosen in Global Typography loads on the published page.
- `font-awesome-free` the icon picker can insert a free Font Awesome icon.
- `wpml` and `weglot` are translation plugins.
- `blocksy` is a theme.
- `toolset` is named in the readme and is not a module name in this tree.

## How to get to it (user POV)

- Google Fonts: Stackable Design System, Global Typography, then a font family control.
- Font Awesome: insert an Icon block and open the icon picker.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Google Fonts can be driven with the Design System open. The published page should request that font family.
Font Awesome free icons are in the icon picker. A Pro kit is not part of this free map.
WPML, Weglot, and Blocksy are setup-required. The blueprint would need each plugin or theme installed and activated before a journey can start.
Toolset is unconfirmed. `src/` has no Toolset module. Do not treat a generic custom field as Toolset.

## Gotchas

- Map status for Toolset: unconfirmed.
- Map status for WPML, Weglot, and Blocksy: setup-required.
- Installing those plugins is outside the current Playground blueprint (`e2e/playground-blueprint.json` activates Stackable only).
