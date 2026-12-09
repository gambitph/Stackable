const { get } = require( '../site' )

const originalFetch = global.fetch

describe( 'get', () => {
	beforeEach( () => {
		global.fetch = jest.fn()
	} )

	afterEach( () => {
		if ( originalFetch === undefined ) {
			delete global.fetch
		} else {
			global.fetch = originalFetch
		}
	} )

	it( 'throws when the HTTP response is unsuccessful without reading its body', async () => {
		const text = jest.fn()

		global.fetch.mockResolvedValue( {
			ok: false,
			status: 404,
			statusText: 'Not Found',
			text,
		} )

		await expect(
			get( 'https://example.com/missing.js' )
		).rejects.toThrow(
			'GET https://example.com/missing.js failed with HTTP 404 Not Found'
		)

		expect( global.fetch ).toHaveBeenCalledWith(
			'https://example.com/missing.js',
			{ headers: {} }
		)
		expect( text ).not.toHaveBeenCalled()
	} )

	it( 'returns the response when the HTTP request succeeds', async () => {
		const headers = {
			'content-type': 'application/javascript',
		}
		const text = jest.fn().mockResolvedValue( 'console.log("Stackable")' )

		global.fetch.mockResolvedValue( {
			ok: true,
			status: 200,
			text,
			headers,
		} )

		await expect(
			get( 'https://example.com/stackable.js' )
		).resolves.toEqual( {
			status: 200,
			text: 'console.log("Stackable")',
			headers,
		} )

		expect( text ).toHaveBeenCalledTimes( 1 )
	} )
} )
