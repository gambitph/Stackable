import { act, render } from '@testing-library/react'
import CodeTextarea from '..'

const mockCodeMirror = {
	getValue: jest.fn( () => 'original' ),
	on: jest.fn(),
	off: jest.fn(),
	setValue: jest.fn(),
}

jest.mock( '@wordpress/codeEditor', () => ( {
	defaultSettings: {},
	initialize: () => ( { codemirror: mockCodeMirror } ),
} ) )

jest.mock( '~stackable/hooks', () => ( {
	useOnScreenOnce: () => true,
} ) )

describe( 'CodeTextarea', () => {
	beforeEach( () => {
		mockCodeMirror.getValue.mockReturnValue( 'original' )
		mockCodeMirror.on.mockClear()
		mockCodeMirror.off.mockClear()
		mockCodeMirror.setValue.mockClear()
	} )

	it( 'cleans up safely when changes are not debounced', () => {
		const { unmount } = render( <CodeTextarea debounceWait={ 0 } /> )

		expect( () => unmount() ).not.toThrow()
		expect( mockCodeMirror.off ).toHaveBeenCalledWith( 'change', expect.any( Function ) )
	} )

	it( 'updates the editor when its value prop changes', () => {
		const { rerender } = render( <CodeTextarea value="original" /> )

		rerender( <CodeTextarea value="updated" /> )

		expect( mockCodeMirror.setValue ).toHaveBeenCalledWith( 'updated' )
	} )

	it( 'uses the latest onChange callback after a rerender', () => {
		const initialOnChange = jest.fn()
		const updatedOnChange = jest.fn()
		const { rerender } = render(
			<CodeTextarea debounceWait={ 0 } onChange={ initialOnChange } />
		)

		rerender( <CodeTextarea debounceWait={ 0 } onChange={ updatedOnChange } /> )
		const changeHandler = mockCodeMirror.on.mock.calls[ 0 ][ 1 ]
		act( () => changeHandler( { getValue: () => 'changed' } ) )

		expect( initialOnChange ).not.toHaveBeenCalled()
		expect( updatedOnChange ).toHaveBeenCalledWith( 'changed' )
	} )
} )
