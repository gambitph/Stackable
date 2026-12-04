/**
 * Internal dependencies
 */
import { PageIcons } from '../page-icons'
import '../store'

/**
 * External dependencies
 */
import { Icon } from '~stackable/block-components/icon'
import { render, act } from '@testing-library/react'

/**
 * WordPress dependencies
 */
import { select } from '@wordpress/data'

const makeSvg = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M${ n } 0h24v24z"/></svg>`

// Renders the given icons the way the editor does: one `Icon` per block, plus
// the hidden sprite that holds their symbols.
const renderIcons = async svgs => {
	const ui = svgs => (
		<>
			{ svgs.map( ( svg, i ) => <Icon key={ i } value={ svg } /> ) }
			<svg id="sprite"><PageIcons /></svg>
		</>
	)
	const view = render( ui( svgs ) )
	await act( async () => {} )
	return {
		...view,
		rerenderIcons: async nextSvgs => {
			view.rerender( ui( nextSvgs ) )
			await act( async () => {} )
		},
		hrefs: () => Array.from( view.container.querySelectorAll( '.stk--inner-svg use' ) ).map( use => use.getAttribute( 'href' ) ),
		symbols: () => Array.from( view.container.querySelectorAll( '#sprite symbol' ) ),
		symbolFor: href => view.container.querySelector( `#sprite symbol[id="${ href.slice( 1 ) }"]` ),
	}
}

describe( 'page icons sprite', () => {
	it( 'shares one symbol between identical icons and removes it when they unmount', async () => {
		const {
			hrefs, symbols, rerenderIcons,
		} = await renderIcons( [ makeSvg( 1 ), makeSvg( 1 ) ] )

		expect( new Set( hrefs() ).size ).toBe( 1 )
		expect( symbols() ).toHaveLength( 1 )

		await rerenderIcons( [ makeSvg( 1 ) ] )
		expect( symbols() ).toHaveLength( 1 )

		await rerenderIcons( [] )
		expect( symbols() ).toHaveLength( 0 )
		expect( select( 'stackable/page-icons' ).getPageIcons().size ).toBe( 0 )
	} )

	describe( 'symbol markup', () => {
		const symbolOf = async svg => {
			const {
				hrefs, symbolFor, container,
			} = await renderIcons( [ svg ] )
			return { symbol: symbolFor( hrefs()[ 0 ] ), container }
		}

		it( 'keeps the viewBox on the symbol and normalizes it on the icon', async () => {
			const { symbol, container } = await symbolOf( '<svg viewBox="-5 -4 20 30"><path d="M0 0"/></svg>' )

			expect( symbol.getAttribute( 'viewBox' ) ).toBe( '-5 -4 20 30' )
			expect( container.querySelector( '.stk--inner-svg use' ).parentElement.getAttribute( 'viewBox' ) ).toBe( '0 0 20 30' )
		} )

		it( 'drops width, height and fill so each icon can use its own color', async () => {
			const { symbol } = await symbolOf( '<svg viewBox="0 0 8 8" width="8" height="8" fill="#f00"><path d="M0 0"/></svg>' )

			expect( symbol.hasAttribute( 'width' ) ).toBe( false )
			expect( symbol.hasAttribute( 'height' ) ).toBe( false )
			expect( symbol.hasAttribute( 'fill' ) ).toBe( false )
		} )

		it( 'keeps fill="none" for outline icons', async () => {
			const { symbol } = await symbolOf( '<svg viewBox="0 0 8 8" fill="none" stroke="currentColor"><path d="M0 0"/></svg>' )

			expect( symbol.getAttribute( 'fill' ) ).toBe( 'none' )
			expect( symbol.getAttribute( 'stroke' ) ).toBe( 'currentColor' )
		} )

		it( 'removes scripts, styles, filters, foreign objects and event handlers', async () => {
			const { symbol } = await symbolOf( '<svg viewBox="0 0 8 8"><style>.a{fill:red}</style><script>alert(1)</script><filter id="f"></filter><foreignObject><div></div></foreignObject><path d="M0 0" onclick="alert(1)" onload=\'alert(2)\'/></svg>' )

			expect( symbol.innerHTML ).toBe( '<path d="M0 0"></path>' )
		} )

		it( 'removes namespaced attributes and data: links', async () => {
			const { symbol } = await symbolOf( '<svg viewBox="0 0 8 8"><image xlink:href="a.png" href="data:image/png;base64,AAAA"/><path d="M0 0" xml:space="preserve"/></svg>' )

			expect( symbol.innerHTML ).not.toMatch( /xlink|xml:|data:/ )
		} )
	} )
} )
