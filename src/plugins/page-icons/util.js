/**
 * Builds the id of the `<symbol>` that holds an icon in the page icons sprite.
 *
 * The id comes from the icon's own markup, so the same icon always gets the same
 * id and two different icons can't be given the same one. A random id can
 * collide, and then one of the icons shows the wrong symbol.
 *
 * Uses the cyrb53 hash (two 32-bit hashes combined into 53 bits), which needs no
 * dependency and makes accidental collisions practically impossible.
 *
 * @param {string} svgString The SVG markup of the icon
 * @return {string} An id that is valid in an HTML id and in a `#fragment` link
 */
/* eslint-disable no-bitwise -- hashing needs 32-bit integer math */
export const getPageIconId = svgString => {
	let h1 = 0xdeadbeef
	let h2 = 0x41c6ce57
	for ( let i = 0; i < svgString.length; i++ ) {
		const code = svgString.charCodeAt( i )
		h1 = Math.imul( h1 ^ code, 2654435761 )
		h2 = Math.imul( h2 ^ code, 1597334677 )
	}
	h1 = Math.imul( h1 ^ ( h1 >>> 16 ), 2246822507 ) ^ Math.imul( h2 ^ ( h2 >>> 13 ), 3266489909 )
	h2 = Math.imul( h2 ^ ( h2 >>> 16 ), 2246822507 ) ^ Math.imul( h1 ^ ( h1 >>> 13 ), 3266489909 )
	const hash = ( 4294967296 * ( 2097151 & h2 ) ) + ( h1 >>> 0 )

	return `stk-page-icons__${ hash.toString( 36 ) }`
}
/* eslint-enable no-bitwise */

/**
 * Parse SVG string to extract attributes and innerHTML without DOM manipulation
 *
 * @param {string} svgString The SVG string to parse
 * @return {Object|null} Object with attributes and innerHTML, or null if invalid
 */
export const parsePageIconSvg = svgString => {
	if ( ! svgString || typeof svgString !== 'string' ) {
		return null
	}

	// Check if it's an SVG tag
	const svgTagMatch = svgString.match( /<svg\s*[^>]*>/i )
	if ( ! svgTagMatch ) {
		return null
	}

	const svgTagStart = svgTagMatch.index
	const svgTagEnd = svgTagStart + svgTagMatch[ 0 ].length
	const svgTag = svgTagMatch[ 0 ]

	// Extract innerHTML (everything between opening and closing tags)
	const closingTagIndex = svgString.lastIndexOf( '</svg>' )
	if ( closingTagIndex === -1 ) {
		return null
	}

	//SVG sanitization
	let rawInnerSVG = svgString.substring( svgTagEnd, closingTagIndex )

	// Remove <foreignObject>, <script>, <style>, <iframe>, and <filter> blocks
	rawInnerSVG = rawInnerSVG.replace( /<(foreignObject|script|style|iframe|filter)[^>]*>[\s\S]*?<\/\1\s*>/gi, '' )

	// Remove standalone <foreignObject>, <script>, <style>, <iframe>, <filter/> self-closing tags
	rawInnerSVG = rawInnerSVG.replace( /<(foreignObject|script|style|iframe|filter)\b[^>]*\/?>/gi, '' )

	// Remove all attributes that are namespaced (e.g. xlink:href, xml:space)
	rawInnerSVG = rawInnerSVG.replace( /\s[\w-]+:[\w-]+="[^"]*"/g, '' )
	rawInnerSVG = rawInnerSVG.replace( /\s[\w-]+:[\w-]+='[^']*'/g, '' )
	rawInnerSVG = rawInnerSVG.replace( /\s[\w-]+:[\w-]+=[^\s"'=<>`]+/g, '' )

	// Mimic safeHTML's event handler cleanup without parsing the SVG as HTML.
	rawInnerSVG = rawInnerSVG.replace( /\son[\w-]+\s*=\s*"[^"]*"/gi, '' )
	rawInnerSVG = rawInnerSVG.replace( /\son[\w-]+\s*=\s*'[^']*'/gi, '' )
	rawInnerSVG = rawInnerSVG.replace( /\son[\w-]+\s*=\s*[^\s"'=<>`]+/gi, '' )

	// Remove href/data-href/src attributes containing data: uris
	rawInnerSVG = rawInnerSVG.replace(
		/\s(?:href|data-href|src)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
		match => {
			const protocols = /(data|javascript|vbscript|file)\s*:/i
			const urlEncoded = /(data|javascript|vbscript|file)%3a/i
			const hasEntity = /&#x?[0-9a-f]+;/i.test( match )

			if ( protocols.test( match ) || urlEncoded.test( match ) || hasEntity ) {
				return ''
			}
			return match
		}
	)

	// Extract attributes from the SVG tag
	const svgAttributes = {}
	const attributesPart = svgTag.replace( /^<svg\s*/i, '' ).replace( />$/, '' )
	if ( attributesPart ) {
		// Match attribute name followed by = and value (with quotes or without)
		const attrRegex = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
		let attrMatch
		while ( ( attrMatch = attrRegex.exec( attributesPart ) ) !== null ) {
			const key = attrMatch[ 1 ]
			const attrNameLower = key.toLowerCase()
			const value = attrMatch[ 2 ] || attrMatch[ 3 ] || attrMatch[ 4 ] || ''
			// Skip width and height as symbols don't need them
			// Skip explicit fills so each <use> instance can inherit its block's icon color.
			// Preserve fill="none" because it is structural for stroke-based icons.
			if ( attrNameLower !== 'width' &&
				attrNameLower !== 'height' &&
				! attrNameLower.startsWith( 'on' ) &&
				( attrNameLower !== 'fill' || value.trim().toLowerCase() === 'none' )
			) {
				svgAttributes[ key ] = value
			}
		}
	}

	return { attributes: svgAttributes, innerHTML: rawInnerSVG }
}
