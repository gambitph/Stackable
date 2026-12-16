/**
 * What the check flips and opens. Edit these lists when Stackable adds a setting or a UI surface.
 */

// Compatibility / behavior options from Settings. For each, the check flips it from whatever the
// upgraded site has, re-screenshots all pages, and compares with the upgraded baseline and the old version.
const COMPAT_OPTIONS = [
	{
		key: 'stackable_use_legacy_frontend_css', label: 'Use Legacy Frontend CSS Loading (new in 3.21.0)', on: '1', off: '',
	},
	{
		key: 'stackable_global_colors_native_compatibility', label: 'Generate Global Colors for native blocks', on: '1', off: '',
	},
	{
		key: 'stackable_disable_block_style_inheritance', label: 'Inherit Block Styles from theme.json (stored inverted)', on: '1', off: '',
	},
	{
		key: 'stackable_use_v3_16_0_color_scheme_inheritance', label: 'Use v3.16.0 Color Scheme Inheritance', on: '1', off: '',
	},
	{
		key: 'stackable_enable_block_defaults', label: 'Block Defaults (Sunsetted)', on: '1', off: '',
	},
	{
		key: 'stackable_v2_frontend_compatibility', label: 'Load version 2 frontend block stylesheet and scripts', on: '1', off: '',
	},
	{
		key: 'stackable_v2_editor_compatibility', label: 'Load version 2 blocks in the editor', on: '1', off: '',
	},
	{
		key: 'stackable_optimize_inline_css', label: 'Optimize inline CSS (Optimization tab)', on: '1', off: '',
	},
	{
		key: 'stackable_optimize_script_load', label: 'Frontend JS and CSS optimization (Optimization tab)', on: '1', off: '',
	},
]

// Editor UI surfaces captured by capture.js (for the coverage list in the report).
const SURFACES = [
	'Design System sidebar (each panel open in turn) + canvas before/after opening it',
	'Block inspector Layout / Style / Advanced tabs, all panels expanded: heading, columns, button, card, icon-list, image',
	'Block toolbar and its Options menu (heading)',
	'Icon picker popover',
	'Design Library modal: Patterns, Pages, Saved tabs',
	'Block inserter searched for "stackable"',
	'First-run guided tour (editor)',
	'Tablet and Mobile editor previews; 768px and 375px frontend',
	'Frontend hover (button, background)',
	'wp-admin: dashboard, plugins list, every Stackable admin page, every Settings tab',
	'Site editor: page with Stackable blocks, Page template, Design System sidebar inside the site editor',
]

module.exports = { COMPAT_OPTIONS, SURFACES }
