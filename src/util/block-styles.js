import { getCleanAttributes, STACKABLE_FILTERS } from './blocks'

import { isEqual } from 'lodash'

import { select } from '@wordpress/data'
import TokenList from '@wordpress/token-list'

const BLOCK_STYLES_FILTER = {
	'stackable/column': [ 'columnWidth', 'columnAdjacentCount' ],
	'stackable/table-of-contents': [ 'text', 'headings' ],
	'stackable/icon-list-item': [ 'parentUniqueId' ],
}

// Ignore additional CSS classes when checking whether the selected block style changed.
const getStyleClass = className => {
	for ( const classToken of new TokenList( className || '' ).values() ) {
		if ( classToken.startsWith( 'is-style-' ) ) {
			return classToken
		}
	}

	return ''
}

export const getBlockStyleAttributesFilter = ( blockName, additionalFilters = [] ) => {
	return [
		'uniqueId',
		'anchor',
		...( STACKABLE_FILTERS[ blockName ] || [] ),
		...( BLOCK_STYLES_FILTER[ blockName ] || [] ),
		...additionalFilters,
	]
}

export const isBlockStyleAttributesModified = ( blockName, styleSlug, _blockAttrs ) => {
	const blockStyleAttrs = select( 'stackable/global-block-styles' ).getBlockStyles( blockName )?.find( item => item.slug === styleSlug )?.nonCssAttributes || {}
	const blockAttrs = getCleanAttributes( _blockAttrs, blockName )
	const filter = getBlockStyleAttributesFilter( blockName, [ 'generatedCss', 'blockStyle', 'modifiedBlockStyle' ] )

	// Non-CSS attributes remain immutable in the saved style, but changes to
	// them must still open the update flow so it can explain that limitation.
	const nonCssAttributesModified = Object.entries( blockStyleAttrs ).some( ( [ attr, value ] ) => {
		if ( attr === 'className' ) {
			return getStyleClass( _blockAttrs.className ) !== getStyleClass( value )
		}

		return ! isEqual( _blockAttrs[ attr ], value )
	} )

	const attrsToRemove = new Set( [ ...filter, ...Object.keys( blockStyleAttrs ) ] )

	attrsToRemove.forEach( attr => {
		if ( blockAttrs[ attr ] ) {
			delete blockAttrs[ attr ]
		}
	} )

	return nonCssAttributesModified || Object.keys( blockAttrs ).length
}
