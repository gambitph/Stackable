export * from './attribute-object'
import { getPermutation } from './util'
import { clone } from './merge-all'

/**
 * External dependencies
 */
import {
	camelCase,
	omit,
	pick,
	upperFirst,
} from 'lodash'

/**
 * WordPress dependencies
 */
import { sprintf } from '@wordpress/i18n'

const createAttrName = ( attrNameTemplate, param1, param2 ) => {
	return camelCase( sprintf( attrNameTemplate, upperFirst( param1 ), upperFirst( param2 ) ) )
}

// getAttrName is called thousands of times while blocks are shown, with the
// same few names, and changing text to camelCase is slow. So we remember each
// name we created. The name only depends on the 3 arguments.
// The remembered names are grouped by template, then by param1, then param2:
// cache.get( template ).get( param1 ).get( param2 ) is the name.
const attrNameCache = new Map()
let attrNameCacheSize = 0
// Just in case, don't let the cache grow forever.
const MAX_CACHED_ATTR_NAMES = 10000

export const getAttrName = ( attrNameTemplate = '%s', param1 = '', param2 = '' ) => {
	// Only remember names made from text. Other values (e.g. null) are rare
	// and could create the same text for different names.
	if ( typeof attrNameTemplate !== 'string' || typeof param1 !== 'string' || typeof param2 !== 'string' ) {
		return createAttrName( attrNameTemplate, param1, param2 )
	}

	if ( attrNameCacheSize >= MAX_CACHED_ATTR_NAMES ) {
		attrNameCache.clear()
		attrNameCacheSize = 0
	}

	let byParam1 = attrNameCache.get( attrNameTemplate )
	if ( ! byParam1 ) {
		byParam1 = new Map()
		attrNameCache.set( attrNameTemplate, byParam1 )
	}
	let byParam2 = byParam1.get( param1 )
	if ( ! byParam2 ) {
		byParam2 = new Map()
		byParam1.set( param1, byParam2 )
	}

	let attrName = byParam2.get( param2 )
	if ( attrName === undefined ) {
		attrName = createAttrName( attrNameTemplate, param1, param2 )
		byParam2.set( param2, attrName )
		attrNameCacheSize++
	}
	return attrName
}

export const getAttrNameFunction = attrNameTemplate => ( param1 = '', param2 = '' ) => {
	return getAttrName( attrNameTemplate, param1, param2 )
}

/**
 * Generates a combination set of attributes with different names.
 *
 * For example: given the name `%sMargin` and array `[ 'Top', 'Bottom' ]`, will output
 * an array of attributes with the names `topMargin` and `bottomMargin`.
 *
 * Example 2: `%sFontSize` and array `[ '', 'Tablet', 'Mobile' ]`, will output
 * `fontSize`, `tabletFontSize` and `mobileFontSize`.
 *
 * Useful for creating attributes for multiple screen sizes. e.g. `mobile`, `tablet`
 *
 * @param {string} attrNameTemplate The attribute name template, will be used with sprintf
 * @param {Object} attrParams The parameters the attribute will have
 * @param {Array} arr1 The names to combine
 * @param {Array} arr2 The names to combine (optional)
 *
 * @return {Object} The attributes
 */
export const createAllCombinationAttributes = ( attrNameTemplate = '', attrParams = {}, arr1 = [], arr2 = [] ) => {
	if ( ! arr2.length ) {
		return arr1.reduce( ( attributes, param1, index ) => {
			// Selector sprintf index
			const newParams = { ...attrParams }
			if ( typeof newParams.selector !== 'undefined' ) {
				newParams.selector = sprintf( newParams.selector, index + 1 )
			}

			attributes[ camelCase( sprintf( attrNameTemplate, param1 ) ) ] = newParams
			return attributes
		}, {} )
	}

	return arr1.reduce( ( attributes, param1 ) => {
		return {
			...attributes,
			...arr2.reduce( ( attributes, param2, index ) => {
				// Selector sprintf index
				const newParams = { ...attrParams }
				if ( typeof newParams.selector !== 'undefined' ) {
					newParams.selector = sprintf( newParams.selector, index + 1 )
				}

				attributes[ camelCase( sprintf( attrNameTemplate, param1, param2 ) ) ] = newParams
				return attributes
			}, {} ),
		}
	}, {} )
}

/**
 * Generates a combination set of attributes with responsive names.
 *
 * @param {string} attrNameTemplate The attribute name template, will be used with sprintf
 * @param {Object} attrParams The parameters the attribute will have
 *
 * @return {Object} The attributes
 */
export const createResponsiveAttributes = ( attrNameTemplate = '', attrParams = {} ) => {
	return createAllCombinationAttributes(
		attrNameTemplate,
		attrParams,
		[ '', 'Tablet', 'Mobile' ]
	)
}

/**
 * Removes attributes from an attribute object.
 *
 * @param {Object} attributes Attribute object
 * @param {Array} namesToOmit Names of attributes (not sprintf'ed) to omit
 * @param {string} attrNameTemplate The attribute name template, will be used with sprintf
 *
 * @return {Object} The attributes
 */
export const omitAttributes = ( attributes = {}, namesToOmit = [], attrNameTemplate = '' ) => {
	return omit( attributes, namesToOmit.map( name => camelCase( sprintf( attrNameTemplate, name ) ) ) )
}

/**
 * Picks specific attributes from an attribute object.
 *
 * @param {Object} attributes Attribute object
 * @param {Array} namesToPick Names of attributes (not sprintf'ed) to omit
 * @param {string} attrNameTemplate The attribute name template, will be used with sprintf
 *
 * @return {Object} The attributes
 */
export const pickAttributes = ( attributes = {}, namesToPick = [], attrNameTemplate = '' ) => {
	if ( ! namesToPick.length ) {
		return attributes
	}
	return pick( attributes, namesToPick.map( name => camelCase( sprintf( attrNameTemplate, name ) ) ) )
}

export const createResponsiveAttributeNames = attrNameTemplate => Object.keys( createResponsiveAttributes( attrNameTemplate ) )

/**
 * Preserve numeric comment attributes that were changed to strings in a
 * registered deprecation. This runs after WordPress applies the current
 * schema, so invalid blocks can still recover the original value.
 *
 * @param {Object} attributes Parsed block attributes.
 * @param {Object} blockType Registered block type.
 * @param {string} _innerHTML Saved block HTML.
 * @param {Object} commentAttributes Raw block comment attributes.
 *
 * @return {Object} Parsed block attributes.
 */
export const coerceLegacyNumericStringAttributes = ( attributes, blockType, _innerHTML, commentAttributes = {} ) => {
	if ( ! blockType?.name?.startsWith( 'stackable/' ) ) {
		return attributes
	}

	const attributeNames = Object.keys( commentAttributes ).filter( attributeName => {
		return typeof commentAttributes[ attributeName ] === 'number' &&
			blockType.attributes?.[ attributeName ]?.type === 'string' &&
			blockType.deprecated?.some( deprecated => deprecated.attributes?.[ attributeName ]?.type === 'number' )
	} )

	if ( ! attributeNames.length ) {
		return attributes
	}

	return attributeNames.reduce( ( newAttributes, attributeName ) => ( {
		...newAttributes,
		[ attributeName ]: String( commentAttributes[ attributeName ] ),
	} ), attributes )
}

const REMOVE_ATTRS = [ 'stkResponsive', 'stkHover', 'stkUnits' ]

/**
 * Adds the necessary tablet, mobile, hover and unit attribute definitions.
 *
 * @param {Object} attributes Attribute object
 *
 * @return {Object} Adjusted attributes
 */
export const expandAttributes = attributes => {
	return Object.keys( attributes ).reduce( ( newAttributes, name ) => {
		const suffixes = [ [ name ] ]

		// Add the new attribute names (the order is important).
		let defaultUnit = 'px'
		if ( newAttributes[ name ].stkUnits ) {
			suffixes.push( [ '', 'Unit' ] )
			defaultUnit = newAttributes[ name ].stkUnits
		}
		if ( newAttributes[ name ].stkResponsive ) {
			suffixes.push( [ '', 'Tablet', 'Mobile' ] )
		}
		if ( newAttributes[ name ].stkHover ) {
			suffixes.push( [ '', 'Hover', 'ParentHover', 'Collapsed' ] )
		}

		const attributeNames = getPermutation( suffixes )
		attributeNames.forEach( attributeName => {
			// Form the new attribute: a copy of the definition without our
			// own stk* settings. (`clone` gives the same deep copy lodash's
			// `omit` did, but much faster, which matters because this runs
			// for every attribute of every block version when the editor
			// loads.)
			const parameters = clone( attributes[ name ] )
			REMOVE_ATTRS.forEach( key => delete parameters[ key ] )

			// Override the default
			if ( attributeName !== name ) {
				parameters.default = ''
			}

			// If this is a unit, then the default value is the unit itself.
			if ( attributeName.startsWith( `${ name }Unit` ) ) {
				parameters.type = 'string'
				parameters.default = defaultUnit
			}

			// Add the new attribute.
			newAttributes[ attributeName ] = parameters
		} )

		return newAttributes
	}, attributes )
}

export const getAttributeName = ( attrName, deviceType = 'desktop', hoverState = 'normal' ) => {
	const deviceAttrName = deviceType.toLowerCase() === 'desktop' ? '' : upperFirst( deviceType )
	const hoverAttrName =
		hoverState === 'normal' ? ''
			: hoverState === 'hover' ? 'Hover'
				: hoverState === 'collapsed' ? 'Collapsed'
					: 'ParentHover'

	// Follow format if supplied.
	if ( attrName?.includes( '%s' ) ) {
		return sprintf( attrName, `${ deviceAttrName }${ hoverAttrName }` )
	}

	return `${ attrName }${ deviceAttrName }${ hoverAttrName }`
}

// This can be used instead of using a hook to prevent rerenderes:
// const { getAttrName } = useAttributeEditHandlers( attrNameTemplate )
// Now:
// const getAttrName = getAttrNameFunc( attrNameTemplate )
export const getAttributeNameFunc = attrNameTemplate => ( attrName, device = 'desktop', state = 'normal' ) => {
	return getAttributeName( getAttrNameFunction( attrNameTemplate )( attrName ), device, state )
}

/**
 * Checks whether an attribute is empty or is considered as an unset block
 * attribute. Handles top, left, right and bottom default attribute.
 *
 * @param {Object} value The value of a block attribute
 *
 * @return {boolean} True if the value is considered to be empty or unset
 */
export const isEmptyAttribute = value => {
	if ( typeof value === 'object' ) {
		return Object.values( value ).every( value => {
			return isEmptyAttribute( value )
		} )
	}
	return ( typeof value === 'undefined' ) || ( ! value && value === '' )
}

export const isEmptyAttributes = values => {
	return values.every( value => isEmptyAttribute( value ) )
}

// Common content attributes across all Stackable blocks that should be preserved.
export const CONTENT_ATTRIBUTES = [
	// Image attributes
	'imageUrl',
	'imageId',
	'imageAlt',
	// Text
	'text',
	// Icon
	// 'icon',
	// Link
	'linkHasLink',
	'linkUrl',
	'linkNewTab',
	'linkRel',
	'linkHasTitle',
	'linkTitle',
	'linkCustomAttributes',
	// Block-level link
	'blockLinkHasLink',
	'blockLinkUrl',
	'blockLinkNewTab',
	'blockLinkRel',
	'blockLinkHasTitle',
	'blockLinkTitle',
	'blockLinkCustomAttributes',
]
