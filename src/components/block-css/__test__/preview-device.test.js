import { BlockCssFunc, CssSaveCompiler } from '../'
import { isMediaQueryInPreview } from '../util'

describe( 'isMediaQueryInPreview', () => {
	it( 'shows the base and desktop styles in the Desktop preview', () => {
		expect( isMediaQueryInPreview( 'desktop', 'Desktop' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'desktopOnly', 'Desktop' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'desktopTablet', 'Desktop' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'tablet', 'Desktop' ) ).toBe( false )
		expect( isMediaQueryInPreview( 'tabletOnly', 'Desktop' ) ).toBe( false )
		expect( isMediaQueryInPreview( 'mobile', 'Desktop' ) ).toBe( false )
	} )

	it( 'adds the tablet styles in the Tablet preview', () => {
		expect( isMediaQueryInPreview( 'desktop', 'Tablet' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'desktopOnly', 'Tablet' ) ).toBe( false )
		expect( isMediaQueryInPreview( 'desktopTablet', 'Tablet' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'tablet', 'Tablet' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'tabletOnly', 'Tablet' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'mobile', 'Tablet' ) ).toBe( false )
	} )

	it( 'adds both the tablet and mobile styles in the Mobile preview', () => {
		expect( isMediaQueryInPreview( 'desktop', 'Mobile' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'desktopOnly', 'Mobile' ) ).toBe( false )
		expect( isMediaQueryInPreview( 'desktopTablet', 'Mobile' ) ).toBe( false )
		expect( isMediaQueryInPreview( 'tablet', 'Mobile' ) ).toBe( true )
		expect( isMediaQueryInPreview( 'tabletOnly', 'Mobile' ) ).toBe( false )
		expect( isMediaQueryInPreview( 'mobile', 'Mobile' ) ).toBe( true )
	} )

	it( 'shows everything when there is no preview device', () => {
		[ 'desktop', 'desktopOnly', 'desktopTablet', 'tablet', 'tabletOnly', 'mobile' ].forEach( mediaQuery => {
			expect( isMediaQueryInPreview( mediaQuery, '' ) ).toBe( true )
			expect( isMediaQueryInPreview( mediaQuery, undefined ) ).toBe( true )
		} )
	} )
} )

describe( 'BlockCssFunc with a preview device', () => {
	// A font size with desktop, tablet, mobile and hover values.
	const style = {
		selector: '.stk-block-heading__text',
		styleRule: 'fontSize',
		attrName: 'fontSize',
		hasUnits: 'px',
		responsive: 'all',
		hover: 'all',
		version: '3.20.0',
		versionAdded: '3.0.0',
		uniqueId: 'abc1234',
		attributes: {
			uniqueId: 'abc1234',
			fontSize: 10,
			fontSizeHover: 11,
			fontSizeTablet: 20,
			fontSizeMobile: 30,
		},
	}
	const editorCss = previewDevice => BlockCssFunc( {
		...style, editorMode: true, previewDevice,
	} )

	it( 'only has the desktop and hover styles in the Desktop preview', () => {
		const css = editorCss( 'Desktop' )
		expect( css ).toContain( '10px' )
		expect( css ).toContain( '11px' )
		expect( css ).not.toContain( '20px' )
		expect( css ).not.toContain( '30px' )
	} )

	it( 'adds the tablet styles in the Tablet preview', () => {
		const css = editorCss( 'Tablet' )
		expect( css ).toContain( '10px' )
		expect( css ).toContain( '11px' )
		expect( css ).toContain( '20px' )
		expect( css ).not.toContain( '30px' )
	} )

	it( 'gives the same css as without a preview device in the Mobile preview', () => {
		expect( editorCss( 'Mobile' ) ).toBe( editorCss( '' ) )
	} )

	it( 'keeps the styles in the same order as without a preview device', () => {
		// Removing the mobile media query from the full css gives the Tablet css.
		const fullCss = editorCss( '' )
		const mobileCss = fullCss.slice( fullCss.lastIndexOf( '\n@media' ) )
		expect( mobileCss ).toContain( '30px' )
		expect( editorCss( 'Tablet' ) ).toBe( fullCss.replace( mobileCss, '' ) )
	} )

	it( 'does not change the saved css', () => {
		const savedCss = previewDevice => {
			const compiler = new CssSaveCompiler()
			BlockCssFunc( {
				...style, editorMode: false, compileCssTo: compiler, previewDevice,
			} )
			return compiler.compile()
		}
		expect( savedCss( 'Desktop' ) ).toBe( savedCss( '' ) )
		expect( savedCss( '' ) ).toContain( '30px' )
	} )
} )
