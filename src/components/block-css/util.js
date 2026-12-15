/**
 * Internal dependencies
 */
import {
	createUniqueClass, getAttributeName, getAttrName, getUniqueBlockClass,
} from '~stackable/util'

/**
 * External dependencies
 */
import compareVersions from 'compare-versions'

/**
 * Forms a media query string for the given devices.
 *
 * @param {string} devices A list of devices: desktop, tablet or mobile
 * @param {number} breakDesktop Tablet breakpoint
 * @param {number} breakTablet Mobile breakpoint
 * @return {string} A media query
 */
export const getMediaQuery = ( devices = 'desktop', breakDesktop = 1024, breakTablet = 768 ) => {
	 // const devices = sortBy( typeof _devices === 'string' ? _devices.split( ',' ).map( d => d.trim() ) : _devices )

	 // This should be identical to styles/breakpoints.scss
	 if ( devices === 'desktopTablet' ) {
		 return '@media screen and (min-width: ' + breakTablet + 'px)'
	 } else if ( devices === 'desktopOnly' ) {
		 return '@media screen and (min-width: ' + breakDesktop + 'px)'
	 } else if ( devices === 'tablet' ) {
		 return '@media screen and (max-width: ' + ( breakDesktop - 1 ) + 'px)'
	 } else if ( devices === 'tabletOnly' ) {
		 return '@media screen and (min-width: ' + breakTablet + 'px) and (max-width: ' + ( breakDesktop - 1 ) + 'px)'
	 } else if ( devices === 'mobile' ) {
		 return '@media screen and (max-width: ' + ( breakTablet - 1 ) + 'px)'
	 }
	return null
}

/**
 * Forms a media query string from WordPress theme.json viewport settings.
 *
 * WordPress 7.1 allows themes to configure these values and uses the same
 * ranges for responsive editor previews. Unlike getMediaQuery, these are
 * maximum viewport widths rather than the start of the next device range.
 *
 * @param {string} devices A list of devices: desktop, tablet or mobile.
 * @param {Object} viewports WordPress viewport settings.
 * @param {string} viewports.tablet Maximum Tablet viewport width.
 * @param {string} viewports.mobile Maximum Mobile viewport width.
 * @return {string|null} A media query, or null for missing settings.
 */
export const getViewportMediaQuery = ( devices = 'desktop', viewports = {} ) => {
	const { tablet, mobile } = viewports
	if ( ! tablet || ! mobile ) {
		return null
	}

	if ( devices === 'desktopTablet' ) {
		return `@media screen and (width > ${ mobile })`
	} else if ( devices === 'desktopOnly' ) {
		return `@media screen and (width > ${ tablet })`
	} else if ( devices === 'tablet' ) {
		return `@media screen and (width <= ${ tablet })`
	} else if ( devices === 'tabletOnly' ) {
		return `@media screen and (width > ${ mobile }) and (width <= ${ tablet })`
	} else if ( devices === 'mobile' ) {
		return `@media screen and (width <= ${ mobile })`
	}

	return null
}

/**
 * The screen sizes (media query names, see getMediaQuery) whose styles can show
 * up in each editor preview device.
 *
 * In the editor, the Tablet and Mobile previews make the canvas as narrow as
 * those screens, so the browser only ever uses these media queries there:
 * - Desktop: the base styles, plus desktop-only and desktop-and-tablet ones.
 * - Tablet: the base styles, plus the tablet ones (and desktop-and-tablet).
 * - Mobile: the base styles, plus both the tablet and the mobile ones, because
 *   tablet styles also apply to smaller screens.
 */
const MEDIA_QUERIES_PER_PREVIEW_DEVICE = {
	Desktop: [ 'desktop', 'desktopOnly', 'desktopTablet' ],
	Tablet: [ 'desktop', 'desktopTablet', 'tablet', 'tabletOnly' ],
	Mobile: [ 'desktop', 'tablet', 'mobile' ],
}

/**
 * Checks whether styles for a screen size can show in the current editor
 * preview. The editor uses this to skip CSS the preview can't show anyway.
 *
 * @param {string} mediaQuery The media query name, e.g. desktop, tablet, mobile
 * or desktopOnly (see getMediaQuery)
 * @param {string} previewDevice The editor preview device: Desktop, Tablet or
 * Mobile. Anything else (e.g. an empty string) means "show all styles".
 *
 * @return {boolean} True if the styles should be generated
 */
export const isMediaQueryInPreview = ( mediaQuery, previewDevice ) => {
	const mediaQueries = MEDIA_QUERIES_PER_PREVIEW_DEVICE[ previewDevice ]
	return ! mediaQueries || mediaQueries.includes( mediaQuery )
}

/**
 * Gets the unique class name for the block, e.g. stk-123abc
 *
 * @param {string} uniqueId The uniqueId attribute of the block
 * @param {sting} clientId The clientId of the block - if in the editor, supply this. If rendering for the save function, leave this blank.
 *
 * @return {string} The block's unique class name
 */
export const getBlockUniqueClassname = ( uniqueId, clientId = '' ) => {
	// const attributeUniqueId = useBlockAttributesContext( attributes => attributes.uniqueId )
	const __blockUniqueClassName = getUniqueBlockClass( uniqueId )

	// If there's no blockUniqueClassName supplied, create one based from the
	// clientId so that we can still generate some styles.
	let _blockUniqueClassName = __blockUniqueClassName
	if ( ! __blockUniqueClassName && clientId ) {
		const tempUniqueId = createUniqueClass( clientId )
		_blockUniqueClassName = getUniqueBlockClass( tempUniqueId )
	}

	return _blockUniqueClassName
}

/**
 * Checks whether the given version is within a range.
 *
 * @param {string} version Semantic version
 * @param {string} versionAdded
 * @param {string} versionDeprecated
 *
 * @return {boolean} True if the version is supported
 */
export const isVersionSupported = ( version, versionAdded, versionDeprecated = '' ) => {
	// If no version was given, just get everything that's not yet deprecated.
	if ( ! version ) {
	  return !! versionDeprecated
	}

	// If given, get styles which...
	return (
	  compareVersions( version, versionAdded ) >= 0 && // Were introduced on the same version.
	  ( ! versionDeprecated || compareVersions( version, versionDeprecated ) === -1 ) // Are not yet deprecated.
	)
}

/**
 * Generates a list of all attribute names. This is fast (faster than the
 * getDependencyAttrnames above). This is fast because the attribute names
 * generated in the list aren't cross checked on whether they're really
 * specified in the block's schema.
 *
 * @param {Array} styleParams
 * @return {Array} All used attribute names
 */
export const getDependencyAttrnamesFast = styleParams => {
	const attrNames = []
	const {
		attrName: _attrName = '',
		dependencies = [], // If this style rerender depends on other attributes, add them here.
		attrNameTemplate = '',
		styles = {},
	} = styleParams

	// Add the attribute name.
	const attrName = attrNameTemplate ? getAttrName( attrNameTemplate, _attrName ) : _attrName
	if ( attrName && ! attrNames.includes( attrName ) ) {
		attrNames.push( attrName )
	}

	// Add the shorthand attributes. We allow multiple styleName to attribute mappings.
	Object.values( styles ).forEach( _attrName => {
		const attrName = attrNameTemplate ? getAttrName( attrNameTemplate, _attrName ) : _attrName
		if ( attrName && ! attrNames.includes( attrName ) ) {
			attrNames.push( attrName )
		}
	} )

	// Add the attribute dependencies.
	dependencies.forEach( _attrName => {
		if ( _attrName ) {
			const attrName = attrNameTemplate ? getAttrName( attrNameTemplate, _attrName ) : _attrName
			if ( attrName && ! attrNames.includes( attrName ) ) {
				attrNames.push( attrName )
			}
		}
	} )

	return [
		...formAllPossibleAttributeNames( attrNames ),
		'uniqueId', // Always include this since this affects all css.
	]
}

// These are all the possible suffixes used.
const ATTR_NAME_MATRIX = [
	[ '', 'Unit' ],
	[ '', 'Tablet', 'Mobile' ],
	[ '', 'Hover', 'ParentHover', 'Collapsed' ],
]

/**
 * Generates all the possible attribute names and suffixes for attribute names.
 * e.g. FontSize = FontSizeTablet, FontSizeMobile, FontSizeUnitTablet, ...
 *
 * @param {Array} attrNames
 * @return {Array} possible attribute names
 */
export const formAllPossibleAttributeNames = attrNames => {
	return attrNames.reduce( ( attrNames, attrName ) => {
		ATTR_NAME_MATRIX[ 0 ].forEach( x => {
			ATTR_NAME_MATRIX[ 1 ].forEach( y => {
				ATTR_NAME_MATRIX[ 2 ].forEach( z => {
					attrNames.push( `${ attrName }${ x }${ y }${ z }` )
				} )
			} )
		} )
		return attrNames
	}, [] )
}

/**
 * Extract attribute names referenced via getAttribute() or attributes[...] in a
 * callback. Used for style fingerprinting when dependencies are incomplete.
 *
 * @param {Function} callback
 * @return {Array<string>} Root attribute names (without device/state suffixes)
 */
export const getCallbackAttributeDependencies = callback => {
	if ( typeof callback !== 'function' ) {
		return []
	}

	const names = new Set()
	const source = callback.toString()

	const getAttributeRegex = /getAttribute\s*\(\s*['"]([^'"]+)['"]/g
	let match = getAttributeRegex.exec( source )
	while ( match ) {
		names.add( match[ 1 ] )
		match = getAttributeRegex.exec( source )
	}

	const attributesAccessRegex = /attributes\s*\[\s*['"]([^'"]+)['"]\s*\]/g
	match = attributesAccessRegex.exec( source )
	while ( match ) {
		names.add( match[ 1 ] )
		match = attributesAccessRegex.exec( source )
	}

	return Array.from( names )
}

/**
 * Serializes only the attribute values that can affect generated block CSS.
 * Used to avoid regenerating CSS when unrelated attributes change (e.g. text).
 *
 * @param {Object} attributes Block attributes
 * @param {Array<string>} attrNames Style dependency attribute names
 * @return {string} Fingerprint string
 */
export const createStyleDependencyFingerprint = ( attributes, attrNames ) => {
	if ( ! attrNames?.length ) {
		return ''
	}

	const values = {}
	for ( let i = 0; i < attrNames.length; i++ ) {
		const attrName = attrNames[ i ]
		if ( attrName in attributes ) {
			values[ attrName ] = attributes[ attrName ]
		}
	}

	return JSON.stringify( values )
}

/**
 * Prepends a class
 *
 * @param {string} selector
 * @param {string} prependString Prepend a class to the selector
 *
 * @return {string} New selector
 */
export const prependClass = ( selector, prependString ) => {
	const getSelector = s => {
		// Pseudoselectors should not be delimited by spaces.
		return `${ prependString || '' }${ s.startsWith( ':' ) ? '' : ' ' }${ s || '' }`.trim()
	}

	if ( Array.isArray( selector ) ) {
		return selector.map( getSelector ).join( ', ' )
	}

	return getSelector( selector )
}

/**
 * Appends a class
 *
 * @param {string} selector
 * @param {string} appendString Class to append
 *
 * @return {string} New selector
 */
export const appendClass = ( selector, appendString ) => {
	const getSelector = s => {
		return `${ s }${ appendString || '' }`.trim()
	}

	if ( Array.isArray( selector ) ) {
		return selector.map( getSelector ).join( ', ' )
	}

	return getSelector( selector )
}

/**
 * Creates a getAttribute function for easy getting of values for the current block.
 *
 * @param {Object} attributes Block attributes
 * @param {string} attrNameTemplate Attribute name template
 *
 * @return {Function} A getAttribute function that uses the attributes and the name template.
 */
export const getAttributeFunc = ( attributes, attrNameTemplate = '' ) => {
	const getAttribute = ( _attrName, device = 'desktop', state = 'normal', getInherited = false ) => {
		const attrName = attrNameTemplate ? getAttrName( attrNameTemplate, _attrName ) : _attrName
		const value = attributes[ getAttributeName( attrName, device, state ) ]

		if ( ! getInherited ) {
			return value
		}

		// If inheriting, return the value if we got one.
		if ( value !== '' && typeof value !== 'undefined' ) {
			return value
		}

		// This is the last inheritance that we can get.
		if ( device === 'desktop' ) {
			return value
		}

		// Try and get an inherited value (e.g. if no tablet is supplied, get the desktop value)
		const nextDevice = device === 'mobile' ? 'tablet' : 'desktop'
		return getAttribute( _attrName, nextDevice, state, getInherited )
	}

	return getAttribute
}
