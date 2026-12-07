/**
 * Design Library images live on Stackable's CDN. When a pattern is inserted,
 * each CDN image is copied into the site's Media Library and the new address
 * is used instead. Any other value is returned unchanged.
 *
 * In its own file so the AI editor build can use the same code.
 */
import { cdnUrl } from 'stackable'
import apiFetch from '@wordpress/api-fetch'

export const checkIfImageUrl = async value => {
	if ( typeof value !== 'string' ) {
		return value
	}

	let attributeUrl, libraryUrl

	try {
		attributeUrl = new URL( value )
		libraryUrl = new URL( cdnUrl )
	} catch ( error ) {
		return value
	}

	if ( attributeUrl.origin !== libraryUrl.origin || ! attributeUrl.pathname.startsWith( libraryUrl.pathname ) ) {
		return value
	}

	const matches = attributeUrl.pathname.match( /\/([^/]+\.(jpe?g|gif|png|mp4|webp))$/i )

	if ( matches ) {
		try {
			const result = await apiFetch( {
				path: '/stackable/v3/design_library_image',
				method: 'POST',
				// eslint-disable-next-line camelcase
				data: { image_url: attributeUrl.href },
			} )
			if ( result.success ) {
				return result.new_url
			}
			console.error( 'Stackable Design Library:', result.message ) // eslint-disable-line no-console
			return value
		} catch ( error ) {
			console.error( 'Stackable Design Library:', error.message ) // eslint-disable-line no-console
			return value
		}
	}
	return value
}
