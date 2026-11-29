/**
 * WordPress dependencies
 */
import { useSelect } from '@wordpress/data'
import { useBlockEditContext } from '@wordpress/block-editor'

/**
 * Internal dependencies
 */
import useCoreResponsiveStylesCompatibility from './use-core-responsive-styles-compatibility'

/**
 * Renders a block's inspector controls only when WordPress can show them: when
 * the block is selected, or when it's the first block of a multi-selection
 * where all the blocks are the same type. This is the same rule WordPress'
 * `<InspectorControls>` uses, so nothing changes in the sidebar. Unselected
 * blocks just skip building inspector components that would never be shown.
 *
 * Usage in a block's edit: `<InspectorGate><InspectorControls /></InspectorGate>`
 *
 * @param {Object} props
 * @param {*} props.children The block's inspector controls
 */
const InspectorGate = ( { children } ) => {
	const { clientId, isSelected } = useBlockEditContext()

	// This always runs (even when the inspector is hidden) so that Core's
	// responsive editing state is restored when the block gets deselected.
	useCoreResponsiveStylesCompatibility( clientId )

	const canShowInspector = useSelect( select => {
		if ( isSelected ) {
			return true
		}
		const {
			isFirstMultiSelectedBlock, getMultiSelectedBlockClientIds, getBlockName,
		} = select( 'core/block-editor' )
		if ( ! isFirstMultiSelectedBlock( clientId ) ) {
			return false
		}
		const blockName = getBlockName( clientId )
		return getMultiSelectedBlockClientIds().every( id => getBlockName( id ) === blockName )
	}, [ clientId, isSelected ] )

	return canShowInspector ? children : null
}

export default InspectorGate
