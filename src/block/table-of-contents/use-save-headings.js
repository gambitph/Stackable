/**
 * External dependencies
 */
import { debounce, isEqual } from 'lodash'

/**
 * WordPress dependencies
 */
import { dispatch, select } from '@wordpress/data'
import {
	useEffect, useMemo, useRef,
} from '@wordpress/element'

// How long to wait after the headings last changed before saving them.
const SAVE_DELAY = 301

/**
 * Saves the Table of Contents headings (kept in the block's state) in the
 * block's `headings` attribute, a short time after they last changed. This
 * way, typing in a heading doesn't save the headings on every key press.
 *
 * The delayed (debounced) function is created only once for the block, so
 * changes close together are saved only once, with the newest headings.
 *
 * @param {Object} props
 * @param {Array} props.headings The headings to save
 * @param {Object} props.attributes The block's attributes
 * @param {Function} props.setAttributes The block's setAttributes
 * @param {string} props.clientId The block's clientId
 */
export const useSaveHeadings = ( {
	headings, attributes, setAttributes, clientId,
} ) => {
	// The delayed save runs after this render, so it reads the newest
	// attributes and setAttributes from here instead of the first render's.
	const latestRef = useRef()
	latestRef.current = { attributes, setAttributes }

	const saveHeadings = useMemo( () => debounce( newHeadings => {
		const { attributes, setAttributes } = latestRef.current
		if ( ! isEqual( attributes.headings, newHeadings ) ) {
			dispatch( 'core/block-editor' ).__unstableMarkNextChangeAsNotPersistent()
			setAttributes( { headings: newHeadings } )
		}
	}, SAVE_DELAY ), [] )

	useEffect( () => {
		if ( isEqual( attributes.headings, headings ) ) {
			saveHeadings.cancel()
		} else {
			saveHeadings( headings )
		}
	}, [ headings ] )

	// When the block is unmounted, save the waiting headings right away if the
	// block is still in the editor (e.g. it was moved), so they aren't lost.
	// If the block was removed, there's nothing to save.
	useEffect( () => () => {
		if ( select( 'core/block-editor' ).getBlock( clientId ) ) {
			saveHeadings.flush()
		} else {
			saveHeadings.cancel()
		}
	}, [] )
}
