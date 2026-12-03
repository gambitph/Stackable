/**
 * Gets the file name of a URL, e.g. "photo.jpg" from "https://site.com/images/photo.jpg?v=2"
 *
 * @param {string} url The URL
 *
 * @return {string} The lowercase file name
 */
const getFileName = url => url.split( /[?#]/ )[ 0 ].split( '/' ).pop().toLowerCase()

// The file types the Design Library sideloads.
const MEDIA_FILE_REGEX = /\.(jpe?g|gif|png|mp4|webp)$/

/**
 * Replaces image URLs in block attributes with sideloaded copies, at the same
 * time instead of one by one.
 *
 * - The same URL is only requested once.
 * - The server reuses an image that is already in the media library when its
 *   file name contains the requested file name (see get_design_library_image).
 *   So a request waits for the earlier requests with a similar file name, like
 *   when the images were sideloaded one by one. This way the same image isn't
 *   added twice to the media library.
 *
 * @param {Array}    attributesToSideload List of [ blockAttributes, attributeName ]
 * @param {Function} sideload             Async function that returns the new value for a value
 */
export const sideloadImages = async ( attributesToSideload, sideload ) => {
	const requestsByUrl = new Map()
	const startedRequests = []

	const startRequest = url => {
		const fileName = getFileName( url )
		if ( ! MEDIA_FILE_REGEX.test( fileName ) ) {
			return sideload( url ) // Not an image, nothing is added to the media library.
		}

		const similarRequests = startedRequests
			.filter( other => other.fileName.includes( fileName ) || fileName.includes( other.fileName ) )
			.map( other => other.request )

		const request = similarRequests.length
			? Promise.all( similarRequests ).then( () => sideload( url ) )
			: sideload( url )

		startedRequests.push( { fileName, request } )
		return request
	}

	await Promise.all( attributesToSideload.map( async ( [ blockAttributes, attributeName ] ) => {
		const value = String( blockAttributes[ attributeName ] )
		if ( ! requestsByUrl.has( value ) ) {
			requestsByUrl.set( value, startRequest( value ) )
		}

		blockAttributes[ attributeName ] = await requestsByUrl.get( value )
	} ) )
}
