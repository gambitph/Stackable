/**
 * Small helpers that tidy up an SVG icon string before it is stored in a block.
 */

/**
 * Adds a new class "ugb-custom-icon" to an SVG string.
 *
 * @param {string} svgString The SVG in string form
 * @param {string} customClass Class to add
 *
 * @return {string} The modified SVG
 */
export const addCustomIconClass = ( svgString, customClass = 'ugb-custom-icon' ) => {
	if ( svgString.match( /(<svg[^>]*class=["'])/ ) ) {
		// Svg with an existing class attribute.
		return svgString.replace( /(<svg[^>]*class=["'])/, `$1${ customClass } ` )
	} else if ( svgString.match( /(<svg)/ ) ) {
		// Svg without a class attribute.
		return svgString.replace( /(<svg)/, `$1 class="${ customClass }"` )
	}
	return svgString
}

/**
 * Cleans up the SVG, removes the <?xml> tag and comments
 *
 * @param {string} svgString The SVG in string form
 */
export const cleanSvgString = svgString => {
	// Get the SVG only
	let newSvg = svgString.replace( /(^[\s\S]*?)(<svg)/gm, '$2' )
		.replace( /(<\/svg>)([\s\S]*)/g, '$1' )

	// Generate a random numbere to append to the IDs
	const svgId = Math.floor( Math.random() * new Date().getTime() ) % 100000
	newSvg = newSvg.replace( /id="([^"]*)"/g, `id="$1-${ svgId }"` )
	newSvg = newSvg.replace( /url\(#([^)]*)\)/g, `url(#$1-${ svgId })` )
	newSvg = newSvg.replace( /href="#([^"]*)"/g, `href="#$1-${ svgId }"` )

	// Remove comments
	if ( newSvg.indexOf( '<!--' ) !== -1 ) {
		newSvg = newSvg.replace( /<!--[\s\S]*?-->/gm, '' )
	}

	// Remove simple grouping so that we can color SVGs.
	for ( let i = 0; i < 2; i++ ) {
		newSvg = newSvg.replace( /\s*<g\s*>([\s\S]*?)<\/g>\s*/gm, '$1' )
	}

	// Remove width and height attribute so that we can control the size (default to 100%)
	newSvg = newSvg.replace( /<svg([^>]*)width=(["'])[^"']*["']([^>]*)/g, '<svg$1$3' )
		.replace( /<svg([^>]*)height=(["'])[^"']*["']([^>]*)/g, '<svg$1$3' )

	return newSvg
}
