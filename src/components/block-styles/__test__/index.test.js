/**
 * BlockStyles only watches the block's className, so it doesn't re-render
 * while the user types. When a style is picked, it still passes all the
 * block's current attributes to the style's onSelect.
 */
import { fireEvent, render } from '@testing-library/react'
import { registerStore } from '@wordpress/data'
import { BlockAttributesProvider } from '~stackable/hooks'
import BlockStyles from '../index'

jest.mock( '@wordpress/block-editor', () => ( {
	useBlockEditContext: () => ( { clientId: 'block-1' } ),
} ) )

// Stand-in for the style picker: one button per style.
let mockRenderCount = 0
jest.mock( '~stackable/components', () => ( {
	StyleControl: ( { options, onSelect } ) => {
		mockRenderCount++
		return options.map( style => (
			<button key={ style.name } onClick={ () => onSelect( style ) }>{ style.name }</button>
		) )
	},
} ) )

// Stand-in for the block editor store, holding the latest attributes.
let storeAttributes = {}
registerStore( 'core/block-editor', {
	reducer: ( state = {} ) => state,
	selectors: {
		getBlockAttributes: () => storeAttributes,
	},
} )

describe( 'BlockStyles', () => {
	it( 'ignores non-className changes and gives onSelect the latest attributes', () => {
		const onStyleSelect = jest.fn( () => ( { extra: true } ) )
		const styles = [
			{ name: 'default', isDefault: true },
			{ name: 'plain', onSelect: onStyleSelect },
		]
		const setAttributes = jest.fn()
		// The same element each time, like in the sidebar where the parent
		// doesn't re-render. Only the attributes context changes.
		const control = <BlockStyles styles={ styles } />
		const renderWith = attributes => (
			<BlockAttributesProvider attributes={ attributes } setAttributes={ setAttributes }>
				{ control }
			</BlockAttributesProvider>
		)

		storeAttributes = { text: 'a', className: '' }
		const { getByText, rerender } = render( renderWith( storeAttributes ) )
		const rendersBefore = mockRenderCount

		// Typing changes the text only, so the control doesn't re-render.
		storeAttributes = { text: 'ab', className: '' }
		rerender( renderWith( storeAttributes ) )
		expect( mockRenderCount ).toBe( rendersBefore )

		fireEvent.click( getByText( 'plain' ) )
		expect( onStyleSelect ).toHaveBeenCalledWith( storeAttributes, expect.anything() )
		expect( setAttributes ).toHaveBeenCalledWith( { extra: true, className: 'is-style-plain' } )
	} )
} )
