/**
 * WordPress dependencies
 */
import { useSelect } from '@wordpress/data'

/**
 * Tells if a block has inner blocks, and the name of its last inner block.
 *
 * This selects only these two values and not the inner blocks themselves.
 * The inner block objects change on every edit inside them (like each typed
 * letter), so selecting them would re-render the block every time.
 *
 * @param {string} clientId The block's client ID
 *
 * @return {Object} `{ hasInnerBlocks, lastBlockName }`
 */
export const useInnerBlocksInfo = clientId => {
	return useSelect( select => {
		const { getBlockOrder, getBlockName } = select( 'core/block-editor' )
		const innerBlockClientIds = getBlockOrder( clientId )
		const lastClientId = innerBlockClientIds[ innerBlockClientIds.length - 1 ]
		return {
			hasInnerBlocks: innerBlockClientIds.length > 0,
			lastBlockName: lastClientId ? getBlockName( lastClientId ) : undefined,
		}
	}, [ clientId ] )
}
