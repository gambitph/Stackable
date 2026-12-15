# Stackable free verification map

This directory is the maintained source for verifying user-facing behavior of the free Stackable plugin.
Read this index before driving the app, then use the matching feature file as the recipe.

Premium features are not listed here.
If `pro__premium_only/` exists, also load `pro__premium_only/.cursor/skills/verify-stackable-premium/`.

The list comes from the readme Description and the public features page.
Where those disagree with the code, the code wins.
Items the code does not implement are marked unconfirmed.
Items that need another plugin are marked setup-required.

## Baseline preconditions

- Launch with `node .cursor/skills/verify-stackable/scripts/launch.js`.
- The run's `WP_PORT` is the port in `verification-evidence/current-free.json`.
- `node .cursor/skills/verify-stackable/scripts/doctor.js` reports free mode, a fresh build, and this run's pid on that port.
- Never drive a Playground this run did not start.

## Driving conventions

- Start every recipe from the baseline state unless its preconditions say otherwise.
- Prefer accessible names, then the stable Stackable classes named in the feature file.
- Style values are entered in the Inspector.
- Read block attributes only as evidence.
- One `drive.js <feature-id>` command runs the whole journey for that file.
- Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- Each journey writes `summary.json` plus the four evidence kinds in the free skill.
- Open screenshots only when `status` is `fail`.
- Record the feature id in `summary.json`.
- Report an unreachable path with the command that failed and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 and one paragraph.
It then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright`, `Gotchas`.

## Features

- [Accordion](./accordion.md) (`free`, proven.)
- [Save block defaults](./block-defaults.md) (`free`, mapped.)
- [Block theme and theme.json](./block-theme.md) (`free`, mapped.)
- [Blockquote](./blockquote.md) (`free`, mapped.)
- [Button](./button.md) (`free`, mapped.)
- [Call to Action](./call-to-action.md) (`free`, mapped.)
- [Card](./card.md) (`free`, mapped.)
- [Carousel](./carousel.md) (`free`, mapped.)
- [Columns background](./columns.md) (`free`, proven.)
- [Count Up](./count-up.md) (`free`, mapped.)
- [Countdown](./countdown.md) (`free`, mapped.)
- [Custom attributes](./custom-attributes.md) (`free`, mapped.)
- [Design Library](./design-library.md) (`free`, proven.)
- [Design System](./design-system.md) (`free`, proven.)
- [Divider](./divider.md) (`free`, mapped.)
- [Existing content](./existing-content.md) (`free`, proven.)
- [Expand / Show More](./expand.md) (`free`, mapped.)
- [Feature Grid](./feature-grid.md) (`free`, mapped.)
- [Feature](./feature.md) (`free`, mapped.)
- [Flexbox controls](./flexbox.md) (`free`, mapped.)
- [Gradient background](./gradients.md) (`free`, mapped.)
- [Heading](./heading.md) (`free`, mapped.)
- [Hero](./hero.md) (`free`, mapped.)
- [Horizontal Scroller](./horizontal-scroller.md) (`free`, mapped.)
- [Hover styles](./hover-styles.md) (`free`, mapped.)
- [Icon Box](./icon-box.md) (`free`, mapped.)
- [Icon Button](./icon-button.md) (`free`, mapped.)
- [Icon Label](./icon-label.md) (`free`, mapped.)
- [Icon List](./icon-list.md) (`free`, mapped.)
- [Icon](./icon.md) (`free`, mapped.)
- [Image Box](./image-box.md) (`free`, mapped.)
- [Image](./image.md) (`free`, mapped.)
- [Integrations](./integrations.md) (`free`, mixed. See Gotchas.)
- [Image and video lightbox](./lightbox.md) (`free`, mapped.)
- [Map](./map.md) (`free`, mapped.)
- [Notification](./notification.md) (`free`, mapped.)
- [Number Box](./number-box.md) (`free`, mapped.)
- [Performance](./performance.md) (`free`, mapped.)
- [Posts](./posts.md) (`free`, mapped.)
- [Price](./price.md) (`free`, mapped.)
- [Pricing Box](./pricing-box.md) (`free`, mapped.)
- [Progress Bar](./progress-bar.md) (`free`, mapped.)
- [Progress Circle](./progress-circle.md) (`free`, mapped.)
- [Responsive editing](./responsiveness.md) (`free`, mapped.)
- [Separator](./separator.md) (`free`, mapped.)
- [Social Buttons](./social-buttons.md) (`free`, mapped.)
- [Spacer](./spacer.md) (`free`, mapped.)
- [Subtitle](./subtitle.md) (`free`, mapped.)
- [Table of Contents](./table-of-contents.md) (`free`, mapped.)
- [Tabs](./tabs.md) (`free`, mapped.)
- [Team Member](./team-member.md) (`free`, mapped.)
- [Testimonial](./testimonial.md) (`free`, mapped.)
- [Text](./text.md) (`free`, mapped.)
- [Timeline](./timeline.md) (`free`, mapped.)
- [UI Kits](./ui-kits.md) (`free`, unconfirmed.)
- [Video Popup](./video-popup.md) (`free`, mapped.)
- [Wireframes](./wireframes.md) (`free`, unconfirmed.)
