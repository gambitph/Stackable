/**
 * Each Stackable block shares its CSS generator through the
 * `stackable.block-style-generator` filter, so code in another script, like
 * Premium's Global Block Style tools, can build a style for that block type.
 */
import { render } from '@testing-library/react'
import { applyFilters } from '@wordpress/hooks'
import withBlockStyleContext from '../with-block-style-context'

describe( 'withBlockStyleContext', () => {
	it( 'shares the block type CSS generator by block name', () => {
		const generator = { name: 'heading styles' }
		const Edit = withBlockStyleContext( generator )( () => <p>edit</p> )

		expect( applyFilters( 'stackable.block-style-generator', null, 'stackable/heading' ) ).toBe( null )
		render( <Edit name="stackable/heading" clientId="a" /> )
		expect( applyFilters( 'stackable.block-style-generator', null, 'stackable/heading' ) ).toBe( generator )
		expect( applyFilters( 'stackable.block-style-generator', null, 'stackable/text' ) ).toBe( null )
	} )
} )
