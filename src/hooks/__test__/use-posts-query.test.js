import { render, waitFor } from '@testing-library/react'
import apiFetch from '@wordpress/api-fetch'
import { usePostsQuery } from '../use-posts-query'

jest.mock( '@wordpress/api-fetch' )

const PostsQueryState = () => {
	const { posts, isRequesting } = usePostsQuery( { type: 'shop_coupon' } )

	return (
		<div
			data-posts={ JSON.stringify( posts ) }
			data-requesting={ isRequesting ? 'true' : 'false' }
		/>
	)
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
} )
