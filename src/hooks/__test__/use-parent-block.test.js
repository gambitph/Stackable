import { useParentBlock } from '../use-parent-block'
import { useSelect } from '@wordpress/data'
import { render } from '@testing-library/react'

jest.mock( '@wordpress/data', () => ( { useSelect: jest.fn() } ) )

// A fake block editor store built from a { clientId: { name, attributes, parent, order } } map.
const mockStore = blocks => {
	const blockEditor = {
		getBlockRootClientId: id => blocks[ id ] ? blocks[ id ].parent || '' : null,
		getBlockName: id => blocks[ id ]?.name || null,
		getBlockAttributes: id => blocks[ id ]?.attributes || null,
		getBlockOrder: id => blocks[ id ]?.order || [],
	}
	useSelect.mockImplementation( selector => selector( () => blockEditor ) )
}

// Renders the hook and returns every value it returned.
const results = []
const Test = ( { clientId } ) => {
	results.push( useParentBlock( clientId ) )
	return null
}

const parentAttributes = { columnGap: 10 }
const order = [ 'a', 'b' ]
const store = ( overrides = {} ) => ( {
	parent: {
		name: 'stackable/columns', attributes: parentAttributes, order,
	},
	a: {
		name: 'stackable/column', attributes: { text: 'A' }, parent: 'parent',
	},
	b: {
		name: 'stackable/column', attributes: { text: 'B' }, parent: 'parent',
	},
	...overrides,
} )

describe( 'useParentBlock', () => {
	beforeEach( () => {
		results.length = 0
	} )

	it( 'returns null for a block at the root', () => {
		mockStore( store() )
		render( <Test clientId="parent" /> )
		expect( results[ 0 ] ).toBeNull()
	} )

	it( 'returns the parent name, attributes and children', () => {
		mockStore( store() )
		render( <Test clientId="a" /> )
		expect( results[ 0 ] ).toEqual( {
			clientId: 'parent',
			name: 'stackable/columns',
			attributes: parentAttributes,
			innerBlocks: [ { clientId: 'a', name: 'stackable/column' }, { clientId: 'b', name: 'stackable/column' } ],
		} )
	} )

	it( 'returns the same object when a sibling is edited', () => {
		mockStore( store() )
		const { rerender } = render( <Test clientId="a" /> )
		mockStore( store( {
			b: {
				name: 'stackable/column', attributes: { text: 'B edited' }, parent: 'parent',
			},
		} ) )
		rerender( <Test clientId="a" /> )
		expect( results[ 1 ] ).toBe( results[ 0 ] )
	} )

	it( 'returns a new object when the parent attributes or children change', () => {
		mockStore( store() )
		const { rerender } = render( <Test clientId="a" /> )
		mockStore( store( {
			parent: {
				name: 'stackable/columns', attributes: { columnGap: 20 }, order,
			},
		} ) )
		rerender( <Test clientId="a" /> )
		expect( results[ 1 ] ).not.toBe( results[ 0 ] )
		expect( results[ 1 ].attributes ).toEqual( { columnGap: 20 } )

		mockStore( store( {
			parent: {
				name: 'stackable/columns', attributes: parentAttributes, order: [ 'b', 'a' ],
			},
		} ) )
		rerender( <Test clientId="a" /> )
		expect( results[ 2 ].innerBlocks.map( block => block.clientId ) ).toEqual( [ 'b', 'a' ] )
	} )
} )
