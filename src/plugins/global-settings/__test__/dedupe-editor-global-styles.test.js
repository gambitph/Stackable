/**
 * Internal dependencies
 */
import { placeLiveGlobalStyles } from '../dedupe-editor-global-styles'

const STYLE_ID = 'stk-global-typography-styles'

const createLiveStyle = ( doc = document ) => {
	const live = doc.createElement( 'style' )
	live.id = STYLE_ID
	live.textContent = 'h2 { font-size: 16px }'
	return live
}

describe( 'placeLiveGlobalStyles', () => {
	it( 'does nothing when the editor head is missing', () => {
		expect( () => placeLiveGlobalStyles( null, [ createLiveStyle() ] ) ).not.toThrow()
	} )

	it( 'keeps the live typography tag and removes the WordPress copy with the same id', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		const stale = iframeDoc.createElement( 'style' )
		stale.id = STYLE_ID
		stale.textContent = 'h2 { font-size: 91px }'
		iframeDoc.head.appendChild( stale )

		placeLiveGlobalStyles( iframeDoc.head, [ live ] )

		const tags = Array.from( iframeDoc.head.querySelectorAll( 'style' ) )
			.filter( node => node.id === STYLE_ID )
		expect( tags ).toHaveLength( 1 )
		expect( tags[ 0 ] ).toBe( live )
		expect( live.textContent ).toContain( '16px' )
	} )

	it( 'leaves unrelated style tags in place', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		const other = iframeDoc.createElement( 'style' )
		other.id = 'wp-global-styles-inline-css'
		iframeDoc.head.appendChild( other )

		placeLiveGlobalStyles( iframeDoc.head, [ live ] )

		expect( other.parentNode ).toBe( iframeDoc.head )
		expect( live.parentNode ).toBe( iframeDoc.head )
	} )
} )
