/**
 * WordPress dependencies
 */
import { createHigherOrderComponent } from '@wordpress/compose'
import { addFilter } from '@wordpress/hooks'
import { BlockStyleProvider } from '~stackable/hooks'

// Each block type's CSS generator, by block name, remembered when the block
// is drawn in the editor. Code in another script, like Premium's Global Block
// Style tools, cannot share this variable, so it asks through the
// `stackable.block-style-generator` filter instead:
// applyFilters( 'stackable.block-style-generator', null, 'stackable/heading' )
const blockStyleGenerators = {}

addFilter( 'stackable.block-style-generator', 'stackable/block-style-generators', ( generator, blockName ) => {
	return generator || blockStyleGenerators[ blockName ] || null
} )

const withBlockStyleContext = blockStyles => createHigherOrderComponent(
	WrappedComponent => props => {
		blockStyleGenerators[ props.name ] = blockStyles
		return (
			<BlockStyleProvider
				blockStyles={ blockStyles }
				clientId={ props.clientId }
				context={ props.context }
			>
				<WrappedComponent { ...props } />
			</BlockStyleProvider>
		)
	},
	'withBlockStyleContext'
)

export default withBlockStyleContext
