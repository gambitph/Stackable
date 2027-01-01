/**
 * WordPress copies a parent <style> into the editor iframe once, when that
 * tag has an id and its CSS targets the canvas (.editor-styles-wrapper or
 * .wp-block). It never updates that copy. Global Typography matches, so after
 * a reset the live tag is empty but the leftover copy still sets the old
 * heading size (#3899).
 *
 * Move the live tags into the editor head, then drop any other <style> with
 * the same id. WordPress copies on iframe load and skips a copy when that id
 * is already in the iframe, so this cleanup is enough when the editor remounts.
 */

export const placeLiveGlobalStyles = ( head, liveElements ) => {
	if ( ! head ) {
		return
	}

	const live = ( liveElements || [] ).filter( Boolean )
	const liveSet = new Set( live )
	const ids = new Set()

	live.forEach( el => {
		if ( el.id ) {
			ids.add( el.id )
		}
		head.appendChild( el )
	} )

	if ( ! ids.size ) {
		return
	}

	// Snapshot first: removing a node mutates the live child list.
	Array.from( head.querySelectorAll( 'style' ) ).forEach( node => {
		if ( liveSet.has( node ) || ! node.id || ! ids.has( node.id ) ) {
			return
		}
		if ( node.parentNode ) {
			node.parentNode.removeChild( node )
		}
	} )
}
