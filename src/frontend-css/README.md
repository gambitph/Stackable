# Frontend CSS

This folder is the code that decides **which Stackable CSS a page gets**.

Since v3.21.0, a page no longer loads one big stylesheet with the styles of every block. It only gets the CSS it can use. That means **where you put a CSS rule now matters**. A rule in the wrong file can be missing on some pages, and the block will look wrong.

This README is for developers who add or move frontend CSS. It uses plain words. A shorter technical overview, and the list of filters you can use, is in [`src/frontend-css.md`](../frontend-css.md).

The code starts in `src/frontend-css.php`. Each step has its own class in this folder.

## The big picture

**Before (the old way):** every page with a Stackable block loaded one big CSS file, `dist/frontend_blocks.css`. That file had the styles of every block, even blocks that were not on the page.

**Now (the new way):** the page gets one inline style tag:

```html
<style id="stk-frontend-css-inline-css">
  /* only the CSS this page can use */
</style>
```

"Inline" means the CSS is printed inside the HTML, not as a separate `.css` file. The `id` is how you can find it when you view the page source.

The CSS inside that tag comes from:

1. the **shared styles** that many blocks use, and
2. the stylesheet of each **block that is actually on the page**,

and then each of those files is **trimmed**: only the rules whose classes appear on the page are kept.

The rules are printed in the same order as they were in the old big stylesheet, so if two rules style the same thing, the same one still wins. That order is called the CSS cascade.

The old big stylesheet is still built. The block editor always uses it. Sites can also turn it back on with a setting (see [Legacy mode and the editor](#legacy-mode-and-the-editor)).

## How a page gets its CSS

Here is the path, from build time to the finished page.

### 1. The build splits the CSS

A **build step** is a command that turns the `.scss` source files (the files you edit) into the `.css` files WordPress can load.

`gulp style-split` (in `gulpfile.js`, run as part of `npm run build:css`) compiles the same sources as the old big stylesheet, but writes them as smaller files:

| File | What it is |
| --- | --- |
| `dist/frontend_core.css` | Shared styles every block may need (`src/common.scss`, `src/styles/*`, `src/block-components/*`, minus the files below) |
| `dist/frontend_core_responsive.css` | Shared styles that live inside media queries, plus a few shared styles that come after the blocks |
| `dist/frontend_color_schemes.css` | Color scheme rules, only used when color schemes are set |
| `dist/frontend_design_system.css` | Spacing & Borders / Buttons & Icons rules, only used when those global settings are set |
| `dist/frontend_theme_{theme}.css` | Theme compatibility styles, only for that theme |
| `dist/blocks/{block}.css` | One file per block, from `src/block/{block}/style.scss` |
| `dist/frontend_css_manifest.php` | The list of blocks and themes that have a file, in the same order as the old big stylesheet |

Next to each of those CSS files, the build also writes a `.rules` file (for example `dist/blocks/heading.rules`). That file is made by `.config/frontend-css-rules.js`. Each line describes one CSS rule: which media query it is in (if any), which classes it needs, the **selectors**, and the style declarations.

A **selector** is the part of a CSS rule that says which HTML elements the rule applies to. In `.stk-button { box-sizing: border-box; }`, the selector is `.stk-button`.

Premium does the same with `gulp premium-style-split`. It writes `dist/blocks/{block}__premium_only.css` and `dist/frontend_css_manifest__premium_only.php`. Premium styles are printed after all of the free ones.

The big stylesheet (`dist/frontend_blocks.css`) is still built, for the editor and for legacy mode.

### 2. The page notes which blocks and classes it has

While WordPress renders the page, `Stackable_Frontend_CSS_Page_Content` (`class-page-content.php`) collects:

- which Stackable blocks are on the page (so we know which block stylesheets to load),
- the Stackable CSS classes in the HTML, such as `stk-block-heading` (so we know which rules can match),
- the most columns a Columns block has (for rules like `.stk-block-column:nth-child(3)`).

It looks at class attributes that contain `stk-`, `ugb-`, or `has-text-align-`. It also includes the classes on the `<body>` tag (see [Gotchas](#gotchas)).

For the post content, this happens before the `<head>` is printed, so that CSS can go in the `<head>`. Content given to `Stackable_Init::enqueue_frontend_assets_for_content()` is detected too. That is used when a page builder prints block HTML without rendering it the usual way. The same call loads the scripts and the styles of those blocks.

### 3. The printer picks the stylesheets

`Stackable_Frontend_CSS_Stylesheets` and `Stackable_Frontend_CSS_Block_Styles` choose:

- the shared stylesheets, and
- the stylesheet of each block on the page (`dist/blocks/{block}.css`).

A **stylesheet handle** is the name WordPress uses for a stylesheet. The shared styles use handles like `ugb-style-css`. Each block uses `stk-block-{block}`, for example `stk-block-heading`. That handle is registered as the block's `style`, so WordPress only queues it when the block is used.

Optional shared files (color schemes, design system, theme) are included too. They are still trimmed, so unused rules in them are not printed.

If the `stackable_force_css_load` filter returns true, every block stylesheet is loaded, and trimming is skipped. That is for pages where Stackable blocks cannot be detected.

### 4. Each stylesheet is trimmed to the page

The printer (`class-printer.php`) calls `Stackable_Frontend_CSS_Rules::get_matching_css()` (`class-rules.php`) for each stylesheet.

That function reads the `.rules` file next to the CSS file, one rule at a time. For each rule, it keeps only the selectors whose classes are on the page. If no selector matches, the whole rule is skipped.

Example: the rule `.stk-button { box-sizing: border-box; }` needs the class `stk-button`. It is only printed when the HTML has that class, no matter which block the class came from.

A few rules are always kept. See [Gotchas](#gotchas).

If a file has no `.rules` file (for example a stylesheet from another plugin), it is printed in full.

### 5. The CSS is printed as one inline style tag

Everything is printed as one `<style id="stk-frontend-css-inline-css">`, in the same order as the old big stylesheet.

Blocks rendered after the `<head>` (widgets, footers) may need more rules. Those rules are first printed in a later `<style>` (for example `stk-frontend-css-2-inline-css`) just before the block. When the page is done, they are moved back into the first `<style>`, so our CSS still comes before the theme's CSS, like the old big stylesheet did.

Custom breakpoints (Settings > Responsiveness) are applied to the free stylesheets when they are printed (`class-breakpoints.php`). The Premium stylesheets keep the default breakpoints, like before. Changing that now would change how existing sites look.

### Content added after the page loads

Two extra cases:

- Content rendered over AJAX or the REST API (for example a "load more" button) brings its own CSS, limited to that content so it does not restyle the rest of the page (`class-injected-content.php`). Custom properties that were set on `:root` are set on the outermost injected elements instead, so the elements inside inherit them the same way.
- A small script, the injected-block loader (`injected-loader.js`, printed by `class-injected-loader.php`), loads the stylesheets of Stackable blocks that scripts add after the page has loaded, for example HTML copied from another page.

## Where should my CSS go?

Ask: **which blocks need this rule, and when is the class in the HTML?**

### A style that only belongs to one block

Put it in that block's own file: `src/block/{block}/style.scss`.

The build turns that file into `dist/blocks/{block}.css`. That file is only loaded when that block is on the page.

The selectors must target that block. Use the block's own class, for example `.stk-block-button`, or a part of that block, for example `.stk-block-button__text`.

```scss
// src/block/button/style.scss
// Fine: this only styles the Button block.
.stk-block-button {
	width: auto;
	min-width: fit-content;
}
```

Media queries in this file stay in the block's CSS file. You do not need to put them somewhere else.

### A style used by more than one block

Do **not** put it in one block's `style.scss`. That file is missing on pages that only have the other blocks.

Put it in a shared place instead:

- `src/block-components/{name}/style.scss` — styles of a component several blocks use, for example the button component.
- `src/styles/` — styles many blocks share (layout, typography, CSS variables, and so on).
- `src/common.scss` — the common styles that blocks also import.

These files go into the shared stylesheets (`frontend_core.css` and friends). The shared styles are included whenever any Stackable block is on the page. The printer then trims them, so a rule is only printed when its classes are on the page.

This is the important distinction: **component styles are not loaded per component**. They are part of the shared stylesheet, then trimmed by class.

#### Example: `.stk-button` styles

The class `.stk-button` is not only used by the Button block. The Icon Button block, and other blocks that render a button, use the same button component.

The `box-sizing` rule and the Safari SVG fix used to live in `src/block/button/style.scss`. In the new loading, that file is only printed when a Button block is on the page. A page with only an Icon Button would have lost those rules.

They now live in `src/block-components/button/style.scss`:

```scss
// src/block-components/button/style.scss
// Shared: any block that renders a .stk-button needs this.
.stk-button {
	&,
	&::before,
	&::after {
		box-sizing: border-box;
	}
}
```

The same kind of move was made for:

- column sizes and order — from the Columns block to the Column block (`src/block/column/style.scss`), because columns also appear inside other blocks, such as accordions and tabs,
- the top / bottom separator color — to the shared separator styles (`src/block-components/separator/style.scss`), because many blocks can have a separator,
- the custom icon color of icon list items — to the Icon List block, because those rules were styling the list, not only the item.

### Theme compatibility styles

Put them in `src/compatibility/{theme}/style.scss`, or write them so they only match one theme class, for example `.stk--is-blocksy-theme`.

The build puts those rules in `dist/frontend_theme_{theme}.css`. That file is only used when that theme is active.

### Color schemes and the design system

Color scheme rules go into `dist/frontend_color_schemes.css`. Design system rules (Spacing & Borders, Buttons & Icons) go into `dist/frontend_design_system.css`. The build splits them out of the shared styles automatically when the selectors match the expected pattern.

Color scheme rules start with a long list of selectors, `$stk-has-color-schemes-selector` from `src/styles/cssvars.scss`. Use that variable for new color scheme rules, for example `:where(#{$stk-has-color-schemes-selector}) .stk-block-foo { ... }`. The list has attribute selectors such as `[class*='stk--background-scheme']`, which cannot be checked by class. So in the `.rules` files, the list needs one **flag** instead: `stk-has-scheme`. PHP (`class-color-schemes.php`) adds that flag to the page classes when a color scheme is used on the page. The flag is never added to the HTML, and the CSS keeps the full list, so the browser matches the same elements as before. If you change the list in `cssvars.scss`, also change `SELECTORS` in `class-color-schemes.php` (a unit test checks they're the same).

### Responsive styles (media queries)

- In a **block** `style.scss`, keep the media query next to the rule. It stays in that block's CSS file.
- In **shared** styles, screen media queries are moved into `dist/frontend_core_responsive.css` by the build.
- Custom breakpoints are applied later, when the CSS is printed, and only on the free stylesheets.

## The golden rule: a block stylesheet only styles its own block

A block stylesheet (`src/block/{block}/style.scss`, built as `dist/blocks/{block}.css`) must only style that block.

Why: `dist/blocks/accordion.css` is only loaded on pages that have an Accordion block. A rule in it that styles another block, for example `.stk-block-columns { ... }`, would be missing on pages without an accordion, and Columns would look different on those pages.

It is fine for a selector to mention another block **as long as it also targets this block**. These are both okay in the Accordion stylesheet:

```scss
// A heading inside an accordion. This can only match when an accordion is on the page.
.stk-block-accordion .stk-block-heading { }

// An accordion inside columns. This can only match when an accordion is on the page.
.stk-block-columns > .stk-block-accordion { }
```

If a rule is truly shared, move it to `src/block-components/` or `src/styles/`, as in the `.stk-button` example above.

### How the scope check works

`tools/check-block-css-scope.js` reads the built block CSS and checks this rule. Every selector in `dist/blocks/{block}.css` must have the block's own class, such as `.stk-block-accordion`. Where that class is in the selector does not matter.

A few of the block's own part classes also count (see `OWN_CLASSES` in that file). Classes inside `:not()` do not count, because `:not(.stk-block-tabs)` matches everything except tabs.

### How to run it

Build the CSS first, then run:

```sh
npm run test:block-css-scope
```

That checks `dist/blocks`. You can also pass another folder:

```sh
npm run test:block-css-scope -- build/stackable/dist/blocks
```

If it fails, move the rule to the stylesheet of the block it styles, or to the shared styles. The `ALLOWED` list in the tool is only for rare exceptions, and each entry must say why.

## Gotchas

These are easy to miss when you add a new style.

**Classes added by JavaScript after the page loads.** The trimmer only sees classes that are in the HTML (and on the `<body>`). To avoid dropping rules for classes our own scripts add, the build scans frontend scripts (`frontend-*.js` and similar) and some PHP that calls `classList.add`. Those classes are treated as already present, or as present when their block is on the page. If you add a new class from a script that is not scanned, the rule may be left out. Prefer putting the class in the saved HTML when you can.

**Classes that are not in the saved HTML.** The page content collector reads `class="..."` attributes in the rendered HTML. If a class never appears there, and is not covered by the script scan above or by the `<body>` classes, rules that need it will be trimmed away.

**`:is()` and `:where()`.** In the `.rules` file, a selector like `:is(.stk-a, .stk-b)` is treated as "one of these classes must be on the page". The rule is kept if any of those classes is present.

**At-rules are always kept.** Rules such as `@font-face` and `@keyframes` are always printed. They do not depend on a class being on the page.

**Files without a `.rules` file are printed in full.** That includes stylesheets from other plugins. Only the files the `style-split` build wrote `.rules` for are trimmed.

**`<body>` classes count.** Classes on the `<body>` tag, such as theme classes (`stk--is-blocksy-theme`) or design-system classes, are included when rules are matched. Some global styles depend on this.

**Vendor-prefixed selectors stay together.** A rule with selectors like `::-moz-selection` is kept or dropped as a whole. Browsers ignore the entire rule if they do not know one of the selectors, so the trimmer does not split them.

**`stackable_force_css_load` skips trimming.** If that filter returns true, every block stylesheet is loaded and the files are printed without trimming.

## Legacy mode and the editor

The setting is in **Settings > Miscellaneous > Backward Compatibility**, labeled **Use Legacy Frontend CSS Loading**. The option name is `stackable_use_legacy_frontend_css`.

- Sites that upgrade from v3.20 or older have this turned on, so their pages keep looking the same.
- New installs get the new loading (the setting is off).

When the setting is on, `plugin.php` loads `src/deprecated/legacy-frontend-css.php`. That file turns the new loading off through hooks:

- it removes `Stackable_Frontend_CSS::start()`, so none of the classes in this folder are connected to WordPress,
- it turns on the `stackable_frontend_css_use_big_stylesheet` filter, so blocks use `dist/frontend_blocks.css` again,
- it applies custom breakpoints the old way.

The new loading starts on `init` (priority 2), after the upgrade check (priority 1) that can turn the setting on.

**The block editor always uses the big stylesheets.** This new loading is only for the frontend (and for AJAX / REST responses that render content for a page).

## How to check that a change works

1. Build the CSS (`npm run build:css`, or a full `npm run build`).
2. Run `npm run test:block-css-scope` so the new rule is in the right file.
3. Open a frontend page that uses the block, and view the page source.
4. Look for `<style id='stk-frontend-css-inline-css'>`. Your rule should be inside it when the page has the classes the rule needs, and should be absent when it does not.
5. Confirm that `frontend_blocks.css` is **not** loaded (no `<link>` to that file). If you see that file, the site is using legacy mode, or you are looking at the editor.
6. To compare with the old loading, turn on **Use Legacy Frontend CSS Loading** in Settings > Miscellaneous > Backward Compatibility, and check the same page again. The two should look the same. Turn it off when you are done.

## FAQ

**Why was my style missing on some pages?**
It was probably in a block stylesheet, but the class it styles also appears in other blocks. Move it to `src/block-components/` or `src/styles/`. See the `.stk-button` example above.

**Can I put a style for `.stk-button` in the Button block?**
Only if it should apply when the Button block itself is on the page, and the selector also targets `.stk-block-button`. If any block that renders `.stk-button` needs the style, put it in `src/block-components/button/style.scss`.

**Are block-component styles loaded only when that component is used?**
No. They are part of the shared stylesheet (`frontend_core.css`). That file is included whenever any Stackable block is on the page. Individual rules are then trimmed: a `.stk-button` rule is only printed when `.stk-button` is in the HTML.

**I added a class with JavaScript. Why is the CSS gone?**
The trimmer looks at the HTML classes (and at classes our scanned frontend scripts add). If your script is not one of those scanned files, put the class in the saved HTML, or add the style in a way that does not depend on a class the trimmer cannot see.

**Does this change how the editor looks?**
No. The editor still uses the big stylesheet.

**How do I turn the old loading back on?**
Settings > Miscellaneous > Backward Compatibility > Use Legacy Frontend CSS Loading. That is the `stackable_use_legacy_frontend_css` option.

**Where is the list of filters?**
See [`src/frontend-css.md`](../frontend-css.md).

## Related files

| File | Role |
| --- | --- |
| `src/frontend-css.php` | Starts the new loading, and registers the legacy setting |
| `src/frontend-css.md` | Shorter overview and the list of filters |
| `src/frontend-css/class-page-content.php` | Collects the blocks and classes on the page |
| `src/frontend-css/class-stylesheets.php` | The stylesheets, their files, and print order |
| `src/frontend-css/class-block-styles.php` | Loads the stylesheets of the blocks on the page |
| `src/frontend-css/class-rules.php` | Trims each stylesheet to the classes on the page |
| `src/frontend-css/class-printer.php` | Prints the combined inline `<style>` |
| `src/frontend-css/class-breakpoints.php` | Applies custom breakpoints to free stylesheets |
| `src/frontend-css/class-color-schemes.php` | Adds the `stk-has-scheme` flag when color schemes are used |
| `src/frontend-css/class-injected-content.php` | CSS for content rendered over AJAX / REST |
| `src/frontend-css/class-injected-loader.php` | Prints the script that styles blocks added later |
| `gulpfile.js` (`style-split`) | Splits the CSS into the `dist/` files |
| `.config/frontend-css-rules.js` | Writes the `.rules` files during the build |
| `tools/check-block-css-scope.js` | Checks that each block stylesheet only styles its own block |
| `src/deprecated/legacy-frontend-css.php` | The old loading, used when the legacy setting is on |
