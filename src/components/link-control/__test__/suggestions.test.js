/**
 * Gutenberg URLInput searches whenever the value is not a full URL. Relative
 * paths such as /about are not full URLs, so selecting a button would open the
 * suggestions Popover. Closed inspector panels hide the field with display:none,
 * and that Popover then appears as an empty box at the top-left of the editor.
 */
import {
	act, fireEvent, render,
} from '@testing-library/react'
import LinkControl from '../index'

let lastUrlInputProps
let disableSuggestionsAtFocus

jest.mock( '@wordpress/block-editor', () => ( {
	URLInput: props => {
		lastUrlInputProps = props
		return (
			<input
				data-testid="url-input"
				onFocus={ () => {
					// WordPress 7.0 and 7.1 URLInput search on focus only if
					// suggestions are already enabled at that moment.
					disableSuggestionsAtFocus = props.disableSuggestions
				} }
			/>
		)
	},
} ) )

jest.mock( '../../dynamic-content-control', () => ( {
	__esModule: true,
	default: ( { children } ) => children,
	useDynamicContentControlProps: () => ( {} ),
} ) )

jest.mock( '../../base-control2', () => ( {
	__esModule: true,
	default: ( { children } ) => children,
	extractControlProps: props => [ props, { help: '' } ],
} ) )

jest.mock( '../../base-control2/hooks', () => ( {
	useControlHandlers: () => [ '', jest.fn() ],
} ) )

jest.mock( '../../base-control2/reset-button', () => ( {
	ResetButton: () => null,
} ) )

describe( 'LinkControl URL suggestions', () => {
	beforeEach( () => {
		lastUrlInputProps = undefined
		disableSuggestionsAtFocus = undefined
	} )

	it( 'keeps suggestions closed for a relative URL until the field is focused', () => {
		const { getByTestId } = render(
			<LinkControl value="/about" onChange={ () => {} } />
		)

		expect( lastUrlInputProps.disableSuggestions ).toBe( true )

		fireEvent.focus( getByTestId( 'url-input' ) )

		expect( lastUrlInputProps.disableSuggestions ).toBe( false )
		expect( disableSuggestionsAtFocus ).toBe( false )
	} )

	it( 'keeps suggestions closed when showSuggestions is false, even if focused', () => {
		const { getByTestId } = render(
			<LinkControl
				value="/about"
				onChange={ () => {} }
				showSuggestions={ false }
			/>
		)

		fireEvent.focus( getByTestId( 'url-input' ) )

		expect( lastUrlInputProps.disableSuggestions ).toBe( true )
	} )

	it( 'closes suggestions after the field blurs', () => {
		jest.useFakeTimers()
		const { getByTestId } = render(
			<LinkControl value="/about" onChange={ () => {} } />
		)

		fireEvent.focus( getByTestId( 'url-input' ) )
		expect( lastUrlInputProps.disableSuggestions ).toBe( false )

		fireEvent.blur( getByTestId( 'url-input' ) )
		act( () => jest.runAllTimers() )

		expect( lastUrlInputProps.disableSuggestions ).toBe( true )
		jest.useRealTimers()
	} )

	it( 'keeps suggestions open if the field is focused again before the blur timeout', () => {
		jest.useFakeTimers()
		const { getByTestId } = render(
			<LinkControl value="/about" onChange={ () => {} } />
		)

		fireEvent.focus( getByTestId( 'url-input' ) )
		fireEvent.blur( getByTestId( 'url-input' ) )
		fireEvent.focus( getByTestId( 'url-input' ) )
		act( () => jest.runAllTimers() )

		expect( lastUrlInputProps.disableSuggestions ).toBe( false )
		jest.useRealTimers()
	} )
} )
