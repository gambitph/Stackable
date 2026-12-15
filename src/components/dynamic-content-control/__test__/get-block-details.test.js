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
} )
