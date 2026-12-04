import { test, expect } from 'e2e/test-utils'

test( 'Oversized Stackable options remain retrievable after cache priming', async ( {
	page,
	admin,
} ) => {
	await admin.visitAdminPage( 'index.php' )

	const response = await page.evaluate( async () => {
		const nonce = ( window as any ).wpApiSettings?.nonce

		if ( ! nonce ) {
			throw new Error( 'WordPress REST nonce is unavailable.' )
		}

		const result = await fetch(
			'/wp-json/stackable-test/v1/oversized-option',
			{
				credentials: 'same-origin',
				headers: {
					'X-WP-Nonce': nonce,
				},
			}
		)

		return {
			status: result.status,
			body: await result.text(),
		}
	} )

	expect(
		response.status,
		`REST request failed: ${ response.status } - ${ response.body }`
	).toBe( 200 )

	const result = JSON.parse( response.body )

	expect( result ).toEqual( {
		primed_map_contains_option: true,
		payload_was_cached: false,
		retrieval_matches: true,
		retrieved_type: 'string',
		retrieved_length: 100001,
	} )
} )
