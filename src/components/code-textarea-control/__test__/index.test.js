import { render } from '@testing-library/react'
import CodeTextareaControl from '..'

const mockCodeTextarea = jest.fn( () => null )

jest.mock( '../..', () => ( {
	BaseControlMultiLabel: () => null,
	CodeTextarea: props => mockCodeTextarea( props ),
} ) )

jest.mock( '@wordpress/components', () => ( {
	BaseControl: ( { children } ) => <div>{ children }</div>,
} ) )

describe( 'CodeTextareaControl', () => {
	it( 'passes editor settings to the code editor', () => {
		const editorSettings = {
			codemirror: { mode: 'application/json' },
		}

		render( <CodeTextareaControl editorSettings={ editorSettings } debounceWait={ 0 } /> )

		expect( mockCodeTextarea ).toHaveBeenCalledWith(
			expect.objectContaining( { editorSettings, debounceWait: 0 } )
		)
	} )

	it( 'passes its label to the code editor', () => {
		render( <CodeTextareaControl label="JSON array" /> )

		expect( mockCodeTextarea ).toHaveBeenCalledWith(
			expect.objectContaining( { label: 'JSON array' } )
		)
	} )
} )
