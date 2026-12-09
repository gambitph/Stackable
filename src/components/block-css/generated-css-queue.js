/**
 * Saves the generatedCss of many blocks in one batched editor update.
 *
 * When the editor opens, every Stackable block creates the CSS that is saved
 * with it, and each block used to save it with its own store update on its own
 * animation frame. Every store update makes the editor re-run all of its
 * `useSelect` calls, so on a page with many blocks this took seconds.
 *
 * Now each block schedules its save here. Right after the next frame is drawn
 * on screen, all the scheduled saves run inside `registry.batch()`, so the
 * editor only reacts once. Each block still makes exactly the same
 * `setAttributes` call as before.
 *
 * We wait until after the frame is drawn (not just for the frame) so that a
 * newly inserted block shows up first. The saved CSS doesn't change how the
 * block looks in the editor, so it doesn't need to be ready for that frame,
 * and saving it before the frame made the browser re-render and restyle the
 * blocks again before showing them.
 *
 * The saved CSS must never fall behind the block's settings when the post is
 * saved, or the frontend shows the previous change instead of the latest one.
 * So:
 * - A save scheduled after a change in the editor (`soon`) runs right after
 *   the current code finishes, not on the next frame. Saving or previewing
 *   right after a change then already includes it, in any editor.
 * - Before WordPress saves a post (Save, Preview, autosave), any save still
 *   waiting for its frame runs first. See the `editor.preSavePost` filter below.
 */

/**
 * WordPress dependencies
 */
import { serialize } from '@wordpress/blocks'
import { dispatch, select } from '@wordpress/data'
import { addFilter } from '@wordpress/hooks'

// The saves waiting to run, per block editor (registry), because block
// previews use their own registry. Each one maps a block's clientId to its
// save function, and is emptied every time the saves run.
const pendingSaves = new Map()

// Runs the waiting saves of one registry in one batch. Returns false if there
// was nothing to run (e.g. they already ran before a post save).
const runPendingSaves = registry => {
	const saves = pendingSaves.get( registry )
	if ( ! saves ) {
		return false
	}
	pendingSaves.delete( registry )
	registry.batch( () => saves.forEach( save => save() ) )
	return true
}

/**
 * Calls the callback right after the browser draws the next frame on screen.
 *
 * `requestAnimationFrame` runs just *before* the browser draws a frame. A
 * `setTimeout` started from there runs as the next task, which is after that
 * frame has been drawn.
 *
 * @param {Function} callback The function to call
 */
const afterNextPaint = callback => {
	window.requestAnimationFrame( () => window.setTimeout( callback, 0 ) )
}

/**
 * Runs a block's generatedCss save right after the next frame is drawn, batched with the
 * saves of the other blocks. If the same block is scheduled again before then,
 * only the newest save runs.
 *
 * @param {Object} registry The block's data registry (from `useRegistry()`)
 * @param {string} clientId The block's clientId
 * @param {Function} save Creates the block's CSS and saves it if it changed
 * @param {Object} options
 * @param {boolean} options.soon Run the saves right after the current code
 *                               finishes instead of after the next frame. Use this
 *                               after a change, so a save started right after
 *                               the change includes the new CSS.
 * @return {Function} Cancels this save (use it as the effect's cleanup)
 */
export const scheduleGeneratedCss = ( registry, clientId, save, { soon = false } = {} ) => {
	if ( ! pendingSaves.has( registry ) ) {
		const saves = new Map()
		pendingSaves.set( registry, saves )

		afterNextPaint( () => {
			if ( pendingSaves.get( registry ) === saves ) {
				runPendingSaves( registry )
			}
		} )
	}
	pendingSaves.get( registry ).set( clientId, save )

	// `queueMicrotask` runs the saves as soon as the current code finishes,
	// before the browser handles the next click or key press. So a Save or
	// Preview the user starts next sees the saved CSS. The saves of all blocks
	// changed at the same time (e.g. by an undo) still run together.
	if ( soon ) {
		window.queueMicrotask( () => runPendingSaves( registry ) )
	}

	return () => {
		const saves = pendingSaves.get( registry )
		if ( saves?.get( clientId ) === save ) {
			saves.delete( clientId )
		}
	}
}

/**
 * Runs every waiting generatedCss save now, without waiting for the next frame.
 *
 * @return {boolean} True if any save ran
 */
export const flushGeneratedCss = () => {
	let didRun = false
	pendingSaves.forEach( ( saves, registry ) => {
		didRun = runPendingSaves( registry ) || didRun
	} )
	return didRun
}

// WordPress turns the blocks into the post's HTML at the start of a post save,
// before this filter. If some blocks were still waiting to save their CSS
// (e.g. they were just added and the next frame wasn't drawn yet, or the
// browser tab was in the background, where animation frames don't run), save
// it now and build the HTML again so the saved post has the latest CSS.
addFilter( 'editor.preSavePost', 'stackable/save-waiting-generated-css', async edits => {
	if ( ! flushGeneratedCss() || ! ( 'content' in edits ) ) {
		return edits
	}

	// Build the post's HTML from the editor's blocks. (The editor also drops a
	// lone empty paragraph here, but there is at least one Stackable block, since
	// one just saved its CSS.)
	const content = serialize( select( 'core/editor' ).getEditorBlocks() )
	if ( content === edits.content ) {
		return edits
	}

	// Also update the editor's copy of the HTML (the save started by setting
	// it to the old HTML), so the editor doesn't think there are unsaved
	// changes after the save.
	dispatch( 'core/editor' ).editPost( { content }, { undoIgnore: true } )
	return { ...edits, content }
} )
