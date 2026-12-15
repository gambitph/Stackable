import { dispatch, useSelect } from '@wordpress/data'
import { useEffect } from '@wordpress/element'

/**
 * Listens to any block selection changes. This is done as a plugin (and not
 * implemented as a hook on a block level) so that we only have one listener
 * active. Doing this prevents errors when our blocks are used inside Query Loop
 * blocks.
 *
 * Used mainly by the useBlockHoverState hook.
 *
 * @return {Object} Null, nothing is rendered
 */
export const BlockHoverState = () => {
	const {
		getEditorDom,
		selectedClientId,
		selectedParent,
		hoverStateClientId,
	} = useSelect( select => {
		const selectedClientId = select( 'core/block-editor' ).getSelectedBlockClientId() || select( 'core/block-editor' ).getFirstMultiSelectedBlockClientId()

		const parentClientId = select( 'core/block-editor' ).getBlockRootClientId( selectedClientId )
		return {
			getEditorDom: select( 'stackable/editor-dom' ).getEditorDom,
			selectedClientId,
			selectedParent: select( 'core/block-editor' ).getBlock( parentClientId ),
			hoverStateClientId: select( 'stackable/hover-state' ).getSelectedBlock(),
		}
	}, [] )

	// Update the hover state store when the selected block changes, or when
	// the blocks inside its parent change (blocks can be added or moved there).
	// The store keeps its old state when the update changes nothing.
	useEffect( () => {
		if ( selectedClientId ) {
			dispatch( 'stackable/hover-state' ).updateSelectedBlock( selectedClientId, getEditorDom() )
		} else if ( hoverStateClientId ) {
			// If there's no selected block anymore, clear the hover states.
			dispatch( 'stackable/hover-state' ).clearSelectedBlock()
		}
	}, [ getEditorDom, selectedParent, selectedClientId, hoverStateClientId ] )

	// Don't render anything.
	return null
}
