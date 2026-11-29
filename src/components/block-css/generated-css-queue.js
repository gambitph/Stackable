/**
 * Saves the generatedCss of many blocks in one batched editor update.
 *
 * When the editor opens, every Stackable block creates the CSS that is saved
 * with it, and each block used to save it with its own store update on its own
 * animation frame. Every store update makes the editor re-run all of its
 * `useSelect` calls, so on a page with many blocks this took seconds.
 *
 * Now each block schedules its save here. On the next animation frame (the same
 * frame the blocks used before) all the scheduled saves run inside
 * `registry.batch()`, so the editor only reacts once. Each block still makes
 * exactly the same `setAttributes` call as before.
 */

// The saves waiting for the next animation frame, per block editor (registry),
// because block previews use their own registry. Each one maps a block's
// clientId to its save function, and is emptied on every frame.
const pendingSaves = new Map()

const runPendingSaves = registry => {
	const saves = pendingSaves.get( registry )
	pendingSaves.delete( registry )
	registry.batch( () => saves.forEach( save => save() ) )
}

/**
 * Runs a block's generatedCss save on the next animation frame, batched with the
 * saves of the other blocks. If the same block is scheduled again before then,
 * only the newest save runs.
 *
 * @param {Object} registry The block's data registry (from `useRegistry()`)
 * @param {string} clientId The block's clientId
 * @param {Function} save Creates the block's CSS and saves it if it changed
 * @return {Function} Cancels this save (use it as the effect's cleanup)
 */
export const scheduleGeneratedCss = ( registry, clientId, save ) => {
	if ( ! pendingSaves.has( registry ) ) {
		pendingSaves.set( registry, new Map() )
		window.requestAnimationFrame( () => runPendingSaves( registry ) )
	}
	pendingSaves.get( registry ).set( clientId, save )

	return () => {
		const saves = pendingSaves.get( registry )
		if ( saves?.get( clientId ) === save ) {
			saves.delete( clientId )
		}
	}
}
