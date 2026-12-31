/**
 * Internal dependencies
 */
import {
	LIVE_GLOBAL_STYLE_ATTR,
	placeLiveGlobalStyles,
	removeStaleGlobalStyleCopies,
	watchStaleGlobalStyleCopies,
} from '../dedupe-editor-global-styles'

const STYLE_ID = 'stk-global-typography-styles'

const createLiveStyle = ( doc = document ) => {
	const live = doc.createElement( 'style' )
	live.id = STYLE_ID
	live.setAttribute( LIVE_GLOBAL_STYLE_ATTR, STYLE_ID )
	live.textContent = 'h2 { font-size: 16px }'
	return live
}

const createCopy = ( doc, {
	id = STYLE_ID,
	attr = STYLE_ID,
	css = 'h2 { font-size: 91px }',
} = {} ) => {
	const copy = doc.createElement( 'style' )
	if ( id ) {
		copy.id = id
	}
	if ( attr ) {
		copy.setAttribute( LIVE_GLOBAL_STYLE_ATTR, attr )
	}
	copy.textContent = css
	return copy
}

describe( 'removeStaleGlobalStyleCopies', () => {
	it( 'does nothing when head is missing', () => {
		const live = createLiveStyle()
		expect( () => removeStaleGlobalStyleCopies( null, [ live ] ) ).not.toThrow()
	} )

	it( 'keeps the live tag and removes a copy with the same id', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		const stale = createCopy( iframeDoc )
		iframeDoc.head.appendChild( stale )
		iframeDoc.head.appendChild( live )

		removeStaleGlobalStyleCopies( iframeDoc.head, [ live ] )

		const tags = iframeDoc.head.querySelectorAll( `#${ STYLE_ID }` )
		expect( tags ).toHaveLength( 1 )
		expect( tags[ 0 ] ).toBe( live )
		expect( live.textContent ).toContain( '16px' )
	} )

	it( 'removes a copy matched only by the live data attribute', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		iframeDoc.head.appendChild( live )
		const stale = createCopy( iframeDoc, { id: '' } )
		iframeDoc.head.appendChild( stale )

		removeStaleGlobalStyleCopies( iframeDoc.head, [ live ] )

		expect( stale.parentNode ).toBeNull()
		expect( live.parentNode ).toBe( iframeDoc.head )
	} )

	it( 'leaves unrelated style tags in place', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		const other = iframeDoc.createElement( 'style' )
		other.id = 'wp-global-styles-inline-css'
		iframeDoc.head.appendChild( other )
		iframeDoc.head.appendChild( live )

		removeStaleGlobalStyleCopies( iframeDoc.head, [ live ] )

		expect( other.parentNode ).toBe( iframeDoc.head )
		expect( live.parentNode ).toBe( iframeDoc.head )
	} )
} )

describe( 'watchStaleGlobalStyleCopies', () => {
	let observerCallback
	let observe
	let disconnectFn
	let OriginalMutationObserver

	beforeEach( () => {
		OriginalMutationObserver = window.MutationObserver
		observe = jest.fn()
		disconnectFn = jest.fn()
		window.MutationObserver = jest.fn( callback => {
			observerCallback = callback
			return {
				observe,
				disconnect: disconnectFn,
			}
		} )
	} )

	afterEach( () => {
		window.MutationObserver = OriginalMutationObserver
	} )

	it( 'observes the editor head for added nodes', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		watchStaleGlobalStyleCopies( iframeDoc.head, [ live ] )

		expect( observe ).toHaveBeenCalledWith( iframeDoc.head, { childList: true } )
	} )

	it( 'removes a copy WordPress adds after the live tag is in the iframe', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		iframeDoc.head.appendChild( live )
		watchStaleGlobalStyleCopies( iframeDoc.head, [ live ] )

		const stale = createCopy( iframeDoc )
		iframeDoc.head.appendChild( stale )
		observerCallback( [ { addedNodes: [ stale ] } ] )

		expect( stale.parentNode ).toBeNull()
		expect( live.parentNode ).toBe( iframeDoc.head )
	} )

	it( 'does not remove the live tag when it is appended', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const live = createLiveStyle()
		watchStaleGlobalStyleCopies( iframeDoc.head, [ live ] )

		iframeDoc.head.appendChild( live )
		observerCallback( [ { addedNodes: [ live ] } ] )

		expect( live.parentNode ).toBe( iframeDoc.head )
	} )

	it( 'disconnects the observer only once', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const disconnect = watchStaleGlobalStyleCopies( iframeDoc.head, [ createLiveStyle() ] )

		disconnect()
		disconnect()

		expect( disconnectFn ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'returns a no-op cleanup when head is missing', () => {
		const disconnect = watchStaleGlobalStyleCopies( null, [ createLiveStyle() ] )
		expect( () => disconnect() ).not.toThrow()
	} )
} )

describe( 'placeLiveGlobalStyles', () => {
	it( 'places every live tag and removes copies of all of them', () => {
		const iframeDoc = document.implementation.createHTMLDocument( 'editor' )
		const ids = [
			'stk-global-typography-styles',
			'stk-global-color-styles',
			'stk-global-color-schemes-styles',
			'stk-global-spacing-and-borders-styles',
			'stk-global-buttons-and-icons-styles',
			'stk-global-preset-controls-styles',
			'stk-global-block-styles',
			'stk-theme-block-size',
		]
		const liveElements = ids.map( id => {
			const live = iframeDoc.createElement( 'style' )
			live.id = id
			live.setAttribute( LIVE_GLOBAL_STYLE_ATTR, id )
			live.textContent = '/* live */'
			return live
		} )

		ids.forEach( id => {
			const stale = createCopy( iframeDoc, {
				id, attr: id, css: '/* stale */',
			} )
			iframeDoc.head.appendChild( stale )
		} )

		const disconnect = placeLiveGlobalStyles( iframeDoc.head, liveElements )

		ids.forEach( ( id, i ) => {
			const tags = iframeDoc.head.querySelectorAll( `#${ id }` )
			expect( tags ).toHaveLength( 1 )
			expect( tags[ 0 ] ).toBe( liveElements[ i ] )
			expect( tags[ 0 ].textContent ).toBe( '/* live */' )
		} )

		disconnect()
	} )
} )
