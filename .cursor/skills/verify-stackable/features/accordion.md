# Accordion

The Accordion block is a collapsible panel.
A user writes a title and panel text, and on the published page the panel stays closed until the title is clicked.

Edition: free.
Map status: proven.

## Sub-features

- `accordion-insert` inserts Accordion from the block inserter and picks the first layout.
- `accordion-copy` the title and panel text are typed into the block.
- `accordion-toggle` the published panel text is hidden until the title is clicked.
- `accordion-save` the post reloads with no invalid-block warning.

## How to get to it (user POV)

- Open a new post.
- Open the block inserter and search `Accordion`.
- Choose Accordion, then the first layout.
- Type the title, open the panel in the editor, and type the panel text.

## Driving it with Playwright

Preconditions:

- Free Playground is healthy and `doctor.js` passed for this run.

- **Insert.** Search `Accordion` and click `.editor-block-list-item-stackable-accordion`.
  Command: `node .cursor/skills/verify-stackable/scripts/drive.js accordion`
- **Write.** Fill the heading textbox, click `.stk-block-accordion__heading`, then fill the text textbox.
- **Save and reload.** The saved content contains `wp:stackable/accordion` and the title.
  Reopening the post shows no "Attempt Block Recovery" and no "unexpected or invalid content".
- **Frontend.** `details.stk-block-accordion` has no `open` attribute until `summary` is clicked.
  The panel text is visible after that click, at 1280×800, 800×1024, and 390×844.
- **Proof.** `verification-evidence/<timestamp>-free/accordion/summary.json` has `"status": "pass"`.
  Open the png files only if status is `fail`.

## Gotchas

- The panel is collapsed in the editor until the heading row is clicked, so the text field needs a forced fill.
- The inner heading and text are different blocks.
  A title typed into the wrong block does not prove the accordion.
- Do not attach this drive to a Playground that was already listening on port 9420.
