import {
	act, render, waitFor,
} from '@testing-library/react'
import apiFetch from '@wordpress/api-fetch'
import { usePostsQuery } from '../use-posts-query'

jest.mock( '@wordpress/api-fetch' )

const PostsQueryState = ( { type = 'shop_coupon' } ) => {
	const { posts, isRequesting } = usePostsQuery( { type } )

	return (
		<div
			data-posts={ JSON.stringify( posts ) }
			data-requesting={ isRequesting ? 'true' : 'false' }
		/>
	)
}

const deferredPromise = () => {
	let resolve
	let reject
	const promise = new Promise( ( _resolve, _reject ) => {
		resolve = _resolve
		reject = _reject
	} )

	return {
		promise, resolve, reject,
	}
}

describe( 'usePostsQuery', () => {
	it( 'settles with no posts when the request fails', async () => {
		apiFetch.mockRejectedValue( new Error( 'Forbidden' ) )

		const { container } = render( <PostsQueryState /> )

		await waitFor( () => {
			expect( container.firstChild ).toHaveAttribute( 'data-posts', '[]' )
			expect( container.firstChild ).toHaveAttribute( 'data-requesting', 'false' )
		} )
	} )

	it( 'ignores a successful response from an obsolete request', async () => {
		const firstRequest = deferredPromise()
		const secondRequest = deferredPromise()
		apiFetch
			.mockReturnValueOnce( firstRequest.promise )
			.mockReturnValueOnce( secondRequest.promise )

		const { container, rerender } = render( <PostsQueryState type="post" /> )
		rerender( <PostsQueryState type="page" /> )

		await act( async () => {
			secondRequest.resolve( [ { id: 2 } ] )
		} )
		await act( async () => {
			firstRequest.resolve( [ { id: 1 } ] )
		} )

		expect( container.firstChild ).toHaveAttribute( 'data-posts', '[{"id":2}]' )
		expect( container.firstChild ).toHaveAttribute( 'data-requesting', 'false' )
	} )

	it( 'ignores a rejection from an obsolete request', async () => {
		const firstRequest = deferredPromise()
		const secondRequest = deferredPromise()
		apiFetch
			.mockReturnValueOnce( firstRequest.promise )
			.mockReturnValueOnce( secondRequest.promise )

		const { container, rerender } = render( <PostsQueryState type="post" /> )
		rerender( <PostsQueryState type="page" /> )

		await act( async () => {
			secondRequest.resolve( [ { id: 2 } ] )
		} )
		await act( async () => {
			firstRequest.reject( new Error( 'Forbidden' ) )
		} )

		expect( container.firstChild ).toHaveAttribute( 'data-posts', '[{"id":2}]' )
		expect( container.firstChild ).toHaveAttribute( 'data-requesting', 'false' )
	} )
} )
