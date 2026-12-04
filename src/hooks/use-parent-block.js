/**
 * WordPress dependencies
 */
import { useSelect } from '@wordpress/data'
import { useMemo } from '@wordpress/element'

const NO_PARENT = {}

/**
 * Gets the parent block of a block, for blocks that only need to know what
 * their parent is (e.g. its name, for the `parentBlock` filters).
 *
 * Unlike `getBlock( parentClientId )`, this doesn't change when something
 * inside the parent changes, like typing into a sibling block. So blocks don't
 * re-render on every keystroke in a neighbouring block.
 *
 * @param {string} clientId The block's client ID
 *
 * @return {Object|null} The parent `{ clientId, name, attributes, innerBlocks }`,
 *                       where innerBlocks lists the children as `{ clientId, name }`.
 *                       null if the block is at the root.
 */
export const useParentBlock = clientId => {
	const {
		parentClientId, name, attributes, innerBlockIds, innerBlockNames,
	} = useSelect( select => {
		const {
			getBlockRootClientId, getBlockName, getBlockAttributes, getBlockOrder,
		} = select( 'core/block-editor' )

		const parentClientId = getBlockRootClientId( clientId )
		if ( ! parentClientId ) {
			return NO_PARENT
		}

		const innerBlockIds = getBlockOrder( parentClientId )
		return {
			parentClientId,
			name: getBlockName( parentClientId ),
			attributes: getBlockAttributes( parentClientId ),
			innerBlockIds,
			// A string so that it only changes when a child's name changes.
			innerBlockNames: innerBlockIds.map( getBlockName ).join( ',' ),
		}
	}, [ clientId ] )

	return useMemo( () => {
		if ( ! parentClientId ) {
			return null
		}
		const names = innerBlockNames.split( ',' )
		return {
			clientId: parentClientId,
			name,
			attributes,
			innerBlocks: innerBlockIds.map( ( id, i ) => ( { clientId: id, name: names[ i ] } ) ),
		}
	}, [ parentClientId, name, attributes, innerBlockIds, innerBlockNames ] )
}
