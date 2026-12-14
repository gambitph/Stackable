# Design System

Global Typography is a site-wide control in the Stackable Design System.
Setting Heading 2 to uppercase changes a Heading block in the editor and on the published page.

Edition: free.
Map status: proven.

## Sub-features

- `global-typography` Heading 2 text-transform can be set to uppercase.
- `heading-inherits` a Heading block inserted afterward uses that transform.
- `global-colors` Global Color Palette is a separate control in the same Design System.
  This journey does not add a color.
- `style-guide` Preview Design System opens the style guide.
  This journey does not open it.

## How to get to it (user POV)

- Open a post.
- Open the Stackable Design System from the editor header (`Stackable Design System`).
- Open Global Typography and set Heading 2's Transform to uppercase.
- Insert a Heading and type into it.

## Driving it with Playwright

Preconditions:

- Free Playground is healthy and `doctor.js` passed for this run.

- **Set the global.** Open the Design System, open `Global Typography`, open the Heading 2 popover, and set the Transform listbox to `uppercase`.
  The save is a `POST` to `/wp-json/wp/v2/settings`.
  Command: `node .cursor/skills/verify-stackable/scripts/drive.js design-system`
- **Insert.** Open Block Inserter, search `Heading`, and click the item whose class contains `stackable-heading`.
  Core Heading is the other result.
  Its class does not contain `stackable-heading`.
  Close the typography popover first.
  It covers the Settings button.
  Type into the heading textbox.
  The editor `h2` computed `text-transform` is `uppercase`.
- **Save and reload.** Saved content contains `wp:stackable/heading`.
  Reopening shows no invalid-block warning.
- **Frontend.** The heading's computed `text-transform` is `uppercase` at 1280×800, 800×1024, and 390×844.
- **Reset.** The journey clicks Heading 2's Reset control before it exits, so the next post on this Playground is not forced to uppercase.
- **Proof.** `summary.json` records `editorTextTransform` and the three viewport transforms.

## Gotchas

- This setting is site-wide.
  A failed journey can leave Heading 2 uppercase.
  Run the reset before another typography check.
- Close the Heading 2 popover before clicking Settings.
  The font search field covers that button until the popover is closed.
- The hex field and color swatch from the Columns journey are not this proof.
- Do not insert the heading with `editor.insertBlock` and a text attribute.
  Type it.
