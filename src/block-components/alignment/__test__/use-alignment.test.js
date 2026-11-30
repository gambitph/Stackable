/**
 * useMarginAutoInnerBlockClass adds a class when a direct inner block has an
 * auto top or bottom margin. The editor styles use it in place of a CSS :has()
 * rule.
 */
import { act, render } from '@testing-library/react'
import { dispatch, registerStore } from '@wordpress/data'
import { useMarginAutoInnerBlockClass } from '../use-alignment'

// A small stand-in for the block editor store with only what the hook reads.
const blocks = {
	parent: { innerBlocks: [ 'text', 'column' ] },
	text: { name: 'stackable/text', attributes: {} },
	column: { name: 'stackable/column', attributes: {} },
}
registerStore( 'core/block-editor', {
	reducer: ( state = blocks, action ) => action.type === 'SET_MARGIN'
		? { ...state, [ action.clientId ]: { ...state[ action.clientId ], attributes: { blockMargin: action.blockMargin } } }
		: state,
	actions: {
		setMargin: ( clientId, blockMargin ) => ( {
			type: 'SET_MARGIN', clientId, blockMargin,
		} ),
	},
	selectors: {
		getBlockOrder: ( state, clientId ) => state[ clientId ]?.innerBlocks || [],
		getBlockName: ( state, clientId ) => state[ clientId ]?.name,
		getBlockAttributes: ( state, clientId ) => state[ clientId ]?.attributes,
	},
} )

const Test = () => <div className={ useMarginAutoInnerBlockClass( 'parent' ) } />

describe( 'useMarginAutoInnerBlockClass', () => {
	it( 'follows the top and bottom auto margins of the inner blocks', () => {
		const { container } = render( <Test /> )
		const getClass = () => container.firstChild.className

		expect( getClass() ).toBe( '' )

		act( () => {
			dispatch( 'core/block-editor' ).setMargin( 'text', { top: 'auto' } )
		} )
		expect( getClass() ).toBe( 'stk--has-margin-auto-inner-block' )

		act( () => {
			dispatch( 'core/block-editor' ).setMargin( 'text', { left: 'auto', bottom: 'auto' } )
		} )
		expect( getClass() ).toBe( 'stk--has-margin-auto-inner-block' )

		// Only left/right auto margins don't need the full height.
		act( () => {
			dispatch( 'core/block-editor' ).setMargin( 'text', { left: 'auto' } )
		} )
		expect( getClass() ).toBe( '' )
	} )

	it( 'ignores columns, like the editor styles always did', () => {
		const { container } = render( <Test /> )
		act( () => {
			dispatch( 'core/block-editor' ).setMargin( 'text', {} )
			dispatch( 'core/block-editor' ).setMargin( 'column', { top: 'auto' } )
		} )
		expect( container.firstChild.className ).toBe( '' )
	} )
} )
