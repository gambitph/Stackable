import { getBlockDetails } from '../index'

describe( 'getBlockDetails', () => {
	it( 'returns only the clientId and the block name', () => {
		const select = jest.fn( () => ( {
			getBlockName: id => id === 'abc' ? 'stackable/heading' : null,
		} ) )
		expect( getBlockDetails( 'abc', select ) ).toEqual( { clientId: 'abc', name: 'stackable/heading' } )
		expect( select ).toHaveBeenCalledWith( 'core/block-editor' )
	} )

	it( 'returns equal objects for the same block, so the store can reuse its cache', () => {
		const select = () => ( { getBlockName: () => 'stackable/text' } )
		expect( getBlockDetails( 'abc', select ) ).toEqual( getBlockDetails( 'abc', select ) )
	} )

	it( 'attaches Gutenberg context when given, without the rest of the block', () => {
		const select = () => ( { getBlockName: () => 'stackable/heading' } )
		const context = { postId: 12, 'stackable/repeaterItem': { index: 1 } }
		expect( getBlockDetails( 'abc', select, context ) ).toEqual( {
			clientId: 'abc',
			name: 'stackable/heading',
			context,
		} )
	} )

	it( 'omits context when it is missing, so the cache key stays { clientId, name }', () => {
		const select = () => ( { getBlockName: () => 'stackable/text' } )
		expect( getBlockDetails( 'abc', select, null ) ).toEqual( { clientId: 'abc', name: 'stackable/text' } )
		expect( getBlockDetails( 'abc', select, undefined ) ).toEqual( { clientId: 'abc', name: 'stackable/text' } )
	} )
} )
