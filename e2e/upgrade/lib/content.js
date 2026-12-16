/**
 * The content fixture: pages that look like what real users build.
 *
 * Every page is created and saved inside the OLD plugin's editor, so the saved
 * block HTML and CSS are exactly what the old version writes. After the upgrade
 * we only open and look at them.
 *
 * - "file" pages load a block HTML file from ./fixtures (parsed by the old editor, then re-saved).
 * - "generated" pages insert every top-level Stackable block and style it.
 * - The "design-library" page is inserted through the Design Library modal (see seed.js).
 */
const path = require( 'path' )

const FIXTURES = path.join( __dirname, '..', 'fixtures' )

// Page HTML comes from fixtures that already live in the repo, so nothing is copied twice.
const E2E = path.join( __dirname, '..', '..' )
const FIXTURE_FILES = {
	'real-site.html': path.join( E2E, 'config', 'post-content.txt' ),
	'design-system.html': path.join( E2E, 'perf', 'fixtures', 'design-system.html' ),
	'color-scheme.html': path.join( E2E, 'perf', 'fixtures', 'color-scheme.html' ),
	'accordion.html': path.join( E2E, 'perf', 'fixtures', 'accordion.html' ),
	'tabs.html': path.join( E2E, 'perf', 'fixtures', 'tabs.html' ),
	'carousel.html': path.join( E2E, 'perf', 'fixtures', 'carousel.html' ),
	'columns.html': path.join( E2E, 'perf', 'fixtures', 'columns.html' ),
}
const fixturePath = file => FIXTURE_FILES[ file ] || path.join( FIXTURES, file )

const PAGES = [
	{
		slug: 'real-site', title: 'Real site (wpstackable.com style page)', file: 'real-site.html',
	},
	{
		slug: 'design-system', title: 'Design system showcase', file: 'design-system.html',
	},
	{
		slug: 'color-scheme', title: 'Color schemes', file: 'color-scheme.html',
	},
	{
		slug: 'accordion', title: 'Accordion', file: 'accordion.html',
	},
	{
		slug: 'tabs', title: 'Tabs', file: 'tabs.html',
	},
	{
		slug: 'carousel', title: 'Carousel', file: 'carousel.html',
	},
	{
		slug: 'columns', title: 'Columns', file: 'columns.html',
	},
	{
		slug: 'all-blocks-styled', title: 'All blocks: backgrounds, borders, typography, hover, responsive', generated: 'styled',
	},
	{
		slug: 'all-blocks-schemes', title: 'All blocks: color schemes, global colors, block styles', generated: 'schemes',
	},
	{
		slug: 'design-library', title: 'Design Library designs', designLibrary: true,
	},
]

/*
 * Attribute values for the generated pages. A value is only set when the block
 * really has that attribute, and only when the type matches (see setTyped in seed.js).
 * "top" attributes go on the top-level block only; "all" go on every block inside it.
 */
const box = n => ( {
	top: n, right: n, bottom: n, left: n,
} )
const VARIANTS = {
	styled: {
		top: {
			hasBackground: true,
			blockBackgroundColor: '#f5f3ff',
			blockBackgroundColorHover: '#ede9fe',
			blockPadding: {
				top: 32, right: 24, bottom: 32, left: 24,
			},
			blockPaddingTablet: box( 20 ),
			blockPaddingMobile: box( 12 ),
			blockMargin: {
				top: 0, right: 0, bottom: 32, left: 0,
			},
			hasBorders: true,
			blockBorderType: 'solid',
			blockBorderColor: '#7c3aed',
			blockBorderWidth: box( 2 ),
			blockBorderRadius: 16,
			blockBorderRadius2: box( 16 ),
			blockShadow: '0 8px 24px rgba(0,0,0,0.15)',
		},
		all: {
			textColor1: '#1e3a8a',
			fontSize: 26,
			fontSizeTablet: 22,
			fontSizeMobile: 18,
			fontWeight: '600',
			letterSpacing: 1,
			lineHeight: 1.5,
			textTransform: 'capitalize',
			fontFamily: 'Georgia',
			buttonBackgroundColor: '#16a34a',
			buttonBackgroundColorHover: '#14532d',
			buttonBorderRadius: 30,
			buttonBorderRadius2: box( 30 ),
			buttonPadding: {
				top: 14, right: 28, bottom: 14, left: 28,
			},
			buttonShadow: '0 4px 0 #14532d',
			iconColor1: '#db2777',
			iconSize: 40,
			hasContainer: true,
			containerBackgroundColor: '#fff7ed',
			containerPadding: box( 24 ),
			containerBorderRadius: 12,
			containerShadow: '0 2px 8px rgba(0,0,0,0.12)',
		},
	},
	schemes: {
		top: {
			hasBackground: true,
			backgroundColorScheme: 'scheme-default-2',
			blockMargin: {
				top: 0, right: 0, bottom: 24, left: 0,
			},
		},
		all: {
			hasContainer: true,
			containerColorScheme: 'scheme-default-3',
			textColor1: 'var(--stk-global-color-brand, #ff0066)',
			iconColor1: 'var(--stk-global-color-teal, #008080)',
		},
	},
}

module.exports = {
	FIXTURES, PAGES, VARIANTS, fixturePath,
}
