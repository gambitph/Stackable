import { getCleanAttributes } from './blocks'
import { getBlockStyleAttributesFilter } from './block-style-attributes'

import { select } from '@wordpress/data'

export { getBlockStyleAttributesFilter }

export const isBlockStyleAttributesModified = ( blockName, styleSlug, _blockAttrs ) => {
	const blockStyleAttrs = select( 'stackable/global-block-styles' ).getBlockStyles( blockName )?.find( item => item.slug === styleSlug )?.nonCssAttributes || {}
	const blockAttrs = getCleanAttributes( _blockAttrs, blockName )
	const filter = getBlockStyleAttributesFilter( blockName, [ 'generatedCss', 'blockStyle', 'modifiedBlockStyle' ] )

	const attrsToRemove = new Set( [ ...filter, ...Object.keys( blockStyleAttrs ) ] )

	attrsToRemove.forEach( attr => {
		if ( blockAttrs[ attr ] ) {
			delete blockAttrs[ attr ]
		}
	} )

	return Object.keys( blockAttrs ).length
}
