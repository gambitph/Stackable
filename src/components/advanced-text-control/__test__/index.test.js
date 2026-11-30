/**
 * The multiline text control shows the latest text without React rewriting
 * the text inside the <textarea> element (only its value changes), and typing
 * in it still sends the new text.
 */
import { fireEvent, render } from '@testing-library/react'
import AdvancedTextControl from '../index'

// The dynamic content button isn't part of this test.
jest.mock( '../../dynamic-content-control', () => ( {
	__esModule: true,
	default: ( { children } ) => children,
	useDynamicContentControlProps: () => ( {} ),
} ) )

// WordPress 6.9+ (our minimum) passes a ref on to the <textarea>. The older
// @wordpress/components used by these tests doesn't, so use a stand-in.
jest.mock( '@wordpress/components', () => {
	const { forwardRef } = jest.requireActual( '@wordpress/element' )
	const TextareaControl = forwardRef( ( {
		value, onChange, className,
	}, ref ) => (
		<textarea ref={ ref } value={ value } className={ className } onChange={ event => onChange( event.target.value ) } />
	) )
	const components = jest.requireActual( '@wordpress/components' )
	return new Proxy( components, {
		get: ( target, name ) => name === 'TextareaControl' ? TextareaControl : target[ name ],
	} )
} )

describe( 'AdvancedTextControl (multiline)', () => {
	it( 'updates the textarea value without changing its child nodes', () => {
		const onChange = jest.fn()
		const renderWith = value => <AdvancedTextControl label="Content" isMultiline value={ value } onChange={ onChange } />

		const { container, rerender } = render( renderWith( 'Hello' ) )
		const textarea = container.querySelector( 'textarea' )
		expect( textarea.value ).toBe( 'Hello' )

		// Watch the textarea's DOM while the text changes from outside (like
		// typing in the block).
		const changes = []
		const observer = new window.MutationObserver( records => changes.push( ...records ) )
		observer.observe( textarea, {
			childList: true, characterData: true, subtree: true,
		} )
		rerender( renderWith( 'Hello world' ) )
		expect( textarea.value ).toBe( 'Hello world' )
		expect( observer.takeRecords().concat( changes ) ).toHaveLength( 0 )
		observer.disconnect()

		fireEvent.change( textarea, { target: { value: 'Hello world!' } } )
		expect( onChange ).toHaveBeenCalledWith( 'Hello world!' )
	} )
} )
