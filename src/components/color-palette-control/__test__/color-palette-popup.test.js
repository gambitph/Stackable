import { ColorPalettePopup } from '../color-palette-popup'
import { render, act } from '@testing-library/react'

jest.mock( '../..', () => ( { AdvancedToolbarControl: () => null } ) )
jest.mock( '@wordpress/block-editor', () => ( { getColorObjectByColorValue: () => undefined } ) )
// Only the color helper is needed, the full util index loads the whole editor.
jest.mock( '~stackable/util', () => ( { extractColor: jest.requireActual( '~stackable/util/colors' ).extractColor } ) )

// A small stand-in for the real color picker (react-colorful inside
// WordPress' ColorPicker). It works the same way: it keeps its own color, takes
// a new `color` prop when it changes, and calls `onChange` when its own color
// changes (e.g. when dragging). Both checks run after the same render, so an
// older `color` prop arriving during a drag makes it send that older color out
// again, which is what made the hex value flicker.
let mockDragTo
let mockShownColor
let mockSelectPalette
jest.mock( '@wordpress/components', () => {
	const {
		useEffect, useRef, useState,
	} = jest.requireActual( '@wordpress/element' )
	const ColorPicker = ( { color, onChange } ) => {
		const last = useRef( color )
		const [ ownColor, setOwnColor ] = useState( color )
		mockDragTo = setOwnColor
		mockShownColor = ownColor
		useEffect( () => {
			if ( color !== last.current ) {
				last.current = color
				setOwnColor( color )
			}
		}, [ color ] )
		useEffect( () => {
			if ( ownColor !== last.current ) {
				last.current = ownColor
				onChange( ownColor )
			}
		}, [ ownColor ] )
		return null
	}
	return {
		ColorPalette: ( { onChange } ) => {
			mockSelectPalette = onChange
			return null
		},
		GradientPicker: () => null,
		ColorPicker,
	}
} )

const renderPopup = ( { onChange = jest.fn(), ...props } = {} ) => {
	const utils = render( <ColorPalettePopup value="#000000" onChange={ onChange } { ...props } /> )
	// Pass a new value to the popup, like the block store does.
	const setValue = value => utils.rerender( <ColorPalettePopup value={ value } onChange={ onChange } { ...props } /> )
	return { onChange, setValue }
}

describe( 'ColorPalettePopup', () => {
	it( 'ignores an older color coming back from the store after a fast drag', () => {
		// Like the block store: changes come back to the popup a bit later, in order.
		const sent = []
		const { onChange, setValue } = renderPopup( { onChange: jest.fn( color => sent.push( color ) ) } )
		const sendBackNext = () => setValue( sent.shift() )

		// Drag quickly through 2 colors before the store has caught up.
		act( () => mockDragTo( '#111111' ) )
		act( () => mockDragTo( '#222222' ) )
		// The first color comes back from the store just as the mouse moves again.
		act( () => {
			sendBackNext()
			mockDragTo( '#333333' )
		} )
		// Let the store catch up with everything that was sent.
		for ( let i = 0; i < 10 && sent.length; i++ ) {
			act( () => sendBackNext() )
		}

		// Only the 3 drag changes were sent out, the picker didn't jump back to
		// an older color, and it ends on the last dragged color.
		expect( onChange.mock.calls ).toEqual( [ [ '#111111' ], [ '#222222' ], [ '#333333' ] ] )
		expect( mockShownColor ).toBe( '#333333' )
	} )

	it( 'shows colors changed outside the picker right away', () => {
		const { onChange, setValue } = renderPopup()

		// e.g. a palette color, the reset button or undo.
		act( () => setValue( '#ff0000' ) )
		expect( mockShownColor ).toBe( '#ff0000' )

		// Also after a drag that the store has already sent back.
		act( () => mockDragTo( '#00ff00' ) )
		act( () => setValue( '#00ff00' ) )
		act( () => setValue( '' ) )
		expect( mockShownColor ).toBe( '' )
		expect( onChange ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'shows the color inside a global color variable', () => {
		const { setValue } = renderPopup()
		act( () => setValue( 'var(--stk-global-color-abc, #123456)' ) )
		expect( mockShownColor ).toBe( '#123456' )
	} )

	it( 'saves the color from preOnChange and knows it when it comes back', () => {
		const preOnChange = color => `var(--stk-global-color-abc, ${ color })`
		const { onChange, setValue } = renderPopup( { preOnChange } )

		act( () => mockDragTo( '#abcdef' ) )
		expect( onChange ).toHaveBeenLastCalledWith( 'var(--stk-global-color-abc, #abcdef)' )

		act( () => setValue( 'var(--stk-global-color-abc, #abcdef)' ) )
		expect( mockShownColor ).toBe( '#abcdef' )
		expect( onChange ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'keeps a palette selection when it matches a pending drag color', () => {
		const sent = []
		const { onChange, setValue } = renderPopup( {
			onChange: jest.fn( color => sent.push( color ) ),
		} )

		// Drag through two colors before the store responds.
		act( () => mockDragTo( '#111111' ) )
		act( () => mockDragTo( '#222222' ) )

		// Select the first color from the palette.
		act( () => mockSelectPalette( '#111111' ) )

		// The palette selection must immediately update the picker.
		expect( mockShownColor ).toBe( '#111111' )

		// The store sends back the two delayed drag updates.
		act( () => setValue( sent.shift() ) )
		expect( mockShownColor ).toBe( '#111111' )

		act( () => setValue( sent.shift() ) )
		expect( mockShownColor ).toBe( '#111111' )

		// Finally, the palette selection itself comes back from the store.
		act( () => setValue( sent.shift() ) )
		expect( mockShownColor ).toBe( '#111111' )

		expect( onChange ).toHaveBeenCalledTimes( 3 )
	} )
} )
