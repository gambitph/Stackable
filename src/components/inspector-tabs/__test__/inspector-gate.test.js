import InspectorGate from '../inspector-gate'
import useCoreResponsiveStylesCompatibility from '../use-core-responsive-styles-compatibility'
import { useBlockEditContext } from '@wordpress/block-editor'
import { useSelect } from '@wordpress/data'
import { render } from '@testing-library/react'

jest.mock( '../use-core-responsive-styles-compatibility', () => jest.fn() )
jest.mock( '@wordpress/block-editor', () => ( { useBlockEditContext: jest.fn() } ) )
jest.mock( '@wordpress/data', () => ( { useSelect: jest.fn() } ) )

// A fake block editor store: block names by clientId and the multi-selection.
const mockStore = ( { names = {}, multiSelected = [] } ) => {
	const blockEditor = {
		getBlockName: id => names[ id ],
		getMultiSelectedBlockClientIds: () => multiSelected,
		isFirstMultiSelectedBlock: id => multiSelected[ 0 ] === id,
	}
	useSelect.mockImplementation( selector => selector( () => blockEditor ) )
}

const renderGate = ( { clientId = 'a', isSelected = false } = {} ) => {
	useBlockEditContext.mockReturnValue( { clientId, isSelected } )
	return render( <InspectorGate><span>Inspector</span></InspectorGate> )
}

describe( 'InspectorGate', () => {
	beforeEach( () => jest.clearAllMocks() )

	it( 'shows the inspector of the selected block', () => {
		mockStore( {} )
		expect( renderGate( { isSelected: true } ).queryByText( 'Inspector' ) ).toBeTruthy()
	} )

	it( 'hides the inspector of an unselected block', () => {
		mockStore( { names: { a: 'stackable/text' } } )
		expect( renderGate().queryByText( 'Inspector' ) ).toBeNull()
	} )

	it( 'shows the inspector of the first block when blocks of the same type are multi-selected', () => {
		mockStore( { names: { a: 'stackable/text', b: 'stackable/text' }, multiSelected: [ 'a', 'b' ] } )
		expect( renderGate( { clientId: 'a' } ).queryByText( 'Inspector' ) ).toBeTruthy()
	} )

	it( 'hides the inspector of the other multi-selected blocks', () => {
		mockStore( { names: { a: 'stackable/text', b: 'stackable/text' }, multiSelected: [ 'a', 'b' ] } )
		expect( renderGate( { clientId: 'b' } ).queryByText( 'Inspector' ) ).toBeNull()
	} )

	it( 'hides the inspector when different block types are multi-selected', () => {
		mockStore( { names: { a: 'stackable/text', b: 'stackable/heading' }, multiSelected: [ 'a', 'b' ] } )
		expect( renderGate( { clientId: 'a' } ).queryByText( 'Inspector' ) ).toBeNull()
	} )

	it( 'keeps the Core responsive styles compatibility running even when hidden', () => {
		mockStore( { names: { a: 'stackable/text' } } )
		renderGate( { clientId: 'a' } )
		expect( useCoreResponsiveStylesCompatibility ).toHaveBeenCalledWith( 'a' )
	} )
} )
