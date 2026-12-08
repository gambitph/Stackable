/**
 * Design Library templates hold placeholder words (for example a sample
 * heading). These are swapped for the default content of the template's
 * category before the pattern is shown or inserted.
 */
import DEFAULT from './design-library-list/default.json'

export const DEFAULT_CONTENT = { ...DEFAULT }

export const replacePlaceholders = ( designContent, designCategory, isDesignLibraryDevMode, type ) => {
	if ( type === 'saved' ) {
		return designContent
	}

	const defaultValues = DEFAULT_CONTENT[ designCategory ]

	if ( defaultValues && ! isDesignLibraryDevMode ) {
		Object.keys( defaultValues ).forEach( key => {
			designContent = designContent.replaceAll( key, defaultValues[ key ] )
		} )
	}

	return designContent
}

/**
 * The category a template id belongs to, for example "hero" for "section-hero-2".
 *
 * @param {string} id Template id.
 * @return {string} Category slug.
 */
export const getCategorySlug = id => {
	if ( typeof id !== 'string' ) {
		return ''
	}
	if ( id.startsWith( 'section-' ) ) {
		// Remove 'section-' prefix and trailing dash + number
		return id.replace( /^section-/, '' ).replace( /-\d+$/, '' )
	}
	// Remove trailing dash + number for other ids
	return id.replace( /-\d+$/, '' )
}
