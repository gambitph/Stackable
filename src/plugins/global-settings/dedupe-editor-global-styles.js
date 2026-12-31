/**
 * WordPress copies our global <style> tags into the editor iframe once and
 * never updates that copy. We then move the live tags into the same iframe, so
 * the canvas can end up with two. After a Design System reset the live tag is
 * correct, but the leftover copy still applies the old CSS (heading sizes).
 *
 * These helpers keep only the live tags. They are editor-only and do not
 * change saved CSS or the frontend.
 */

export const LIVE_GLOBAL_STYLE_ATTR = 'data-stk-global-style'

export const markLiveGlobalStyle = ( el, id ) => {
	el?.setAttribute( 'id', id )
	el?.setAttribute( LIVE_GLOBAL_STYLE_ATTR, id )
}

const collectMatchers = liveElements => {
	const liveSet = new Set()
	const ids = new Set()
	const attrs = new Set()

	;( liveElements || [] ).forEach( live => {
		if ( ! live ) {
			return
		}
		liveSet.add( live )
		if ( live.id ) {
			ids.add( live.id )
		}
		const attr = live.getAttribute?.( LIVE_GLOBAL_STYLE_ATTR )
		if ( attr ) {
			attrs.add( attr )
		}
	} )

	return {
		liveSet, ids, attrs,
	}
}

const isStaleGlobalStyleCopy = ( node, matchers ) => {
	if ( ! node || node.nodeType !== 1 || matchers.liveSet.has( node ) ) {
		return false
	}

	if ( node.id && matchers.ids.has( node.id ) ) {
		return true
	}

	const attr = node.getAttribute?.( LIVE_GLOBAL_STYLE_ATTR )
	return Boolean( attr && matchers.attrs.has( attr ) )
}

const removeNode = node => {
	if ( node?.parentNode ) {
		node.parentNode.removeChild( node )
	}
}

/**
 * Drop copies of our live global style tags that are not the live elements.
 *
 * @param {Element} head Head (iframe or parent) that holds the style tags.
 * @param {Element[]} liveElements The live style tags Stackable owns.
 */
export const removeStaleGlobalStyleCopies = ( head, liveElements ) => {
	if ( ! head ) {
		return
	}

	const matchers = collectMatchers( liveElements )
	if ( ! matchers.liveSet.size ) {
		return
	}

	// Snapshot first: removing a node mutates the live child list.
	Array.from( head.querySelectorAll( 'style' ) ).forEach( node => {
		if ( isStaleGlobalStyleCopy( node, matchers ) ) {
			removeNode( node )
		}
	} )
}

/**
 * Watch the editor head for WordPress adding another copy of our live tags.
 *
 * @param {Element} head Head (iframe or parent) to observe.
 * @param {Element[]} liveElements The live style tags Stackable owns.
 * @return {Function} Disconnect the observer. Safe to call more than once.
 */
export const watchStaleGlobalStyleCopies = ( head, liveElements ) => {
	if ( ! head || typeof MutationObserver === 'undefined' ) {
		return () => {}
	}

	const matchers = collectMatchers( liveElements )
	if ( ! matchers.liveSet.size ) {
		return () => {}
	}

	const observer = new MutationObserver( mutations => {
		mutations.forEach( mutation => {
			mutation.addedNodes.forEach( node => {
				if ( isStaleGlobalStyleCopy( node, matchers ) ) {
					removeNode( node )
				}
			} )
		} )
	} )

	observer.observe( head, { childList: true } )

	let disconnected = false
	return () => {
		if ( disconnected ) {
			return
		}
		disconnected = true
		observer.disconnect()
	}
}

/**
 * Move the live tags into the editor head, drop any WordPress copies, and
 * keep watching so a later copy is dropped too.
 *
 * @param {Element} head Head (iframe or parent) that should hold the live tags.
 * @param {Element[]} liveElements The live style tags Stackable owns.
 * @return {Function} Disconnect the observer. Safe to call more than once.
 */
export const placeLiveGlobalStyles = ( head, liveElements ) => {
	if ( ! head ) {
		return () => {}
	}

	const live = ( liveElements || [] ).filter( Boolean )
	const disconnect = watchStaleGlobalStyleCopies( head, live )
	live.forEach( el => head.appendChild( el ) )
	removeStaleGlobalStyleCopies( head, live )
	return disconnect
}
