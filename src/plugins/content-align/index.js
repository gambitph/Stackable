/**
 * WordPress dependencies
 */
import { useSelect, dispatch } from '@wordpress/data'
import { useEffect } from '@wordpress/element'
import { usePrevious } from '@wordpress/compose'

export const ContentAlign = () => {
	const {
		hasStkAlign, align, innerBlockContentAlign, clientId,
	} = useSelect( select => {
		const {
			getSelectedBlockClientId, getBlockName, getBlockAttributes,
		} = select( 'core/block-editor' )
		const clientId = getSelectedBlockClientId()
		// Read the name and attributes directly. The whole block (with its inner
		// blocks) would be rebuilt on every edit inside the selected block.
		const blockName = getBlockName( clientId ) || ''
		const attributes = getBlockAttributes( clientId )
		return {
			clientId,
			hasStkAlign: blockName.startsWith( 'stackable/' ) && select( 'core/blocks' ).getBlockType( blockName )?.supports?.stkAlign,
			align: attributes?.align,
			innerBlockContentAlign: attributes?.innerBlockContentAlign,
		}
	}, [] )

	const previousClientId = usePrevious( clientId )

	useEffect( () => {
		if ( hasStkAlign && align !== innerBlockContentAlign && previousClientId === clientId ) {
			let newContentAlign
			switch ( align ) {
				case 'center':
					newContentAlign = ''
					break
				case 'wide':
					newContentAlign = 'alignwide'
					break
				case 'full':
					newContentAlign = 'alignfull'
					break
				case '':
				case undefined:
					newContentAlign = ''
					break
				default: break
			}

			if ( typeof newContentAlign !== 'undefined' ) {
				dispatch( 'core/block-editor' ).updateBlockAttributes( clientId, { innerBlockContentAlign: newContentAlign } ) // eslint-disable-line stackable/no-update-block-attributes
			}
		}
	}, [ align ] )

	return null
}

