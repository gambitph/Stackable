import PanelBody from '../panel-body'
import useResponsiveControlVisibility from '~stackable/hooks/use-responsive-control-visibility'
import { useBlockEditContext } from '@wordpress/block-editor'
import { startTransition } from '@wordpress/element'
import { render, act } from '@testing-library/react'

jest.mock( '~stackable/hooks/use-responsive-control-visibility', () => jest.fn() )
jest.mock( '@wordpress/block-editor', () => ( { useBlockEditContext: jest.fn() } ) )
// Keep the real hooks, but hold on to transition updates so each test can
// check what's shown before and after the transition runs.
jest.mock( '@wordpress/element', () => ( {
	...jest.requireActual( '@wordpress/element' ),
	startTransition: jest.fn(),
} ) )

const runTransitions = () => act( () => {
	startTransition.mock.calls.forEach( ( [ update ] ) => update() )
} )

let panelCount = 0
const renderPanel = ( props = {} ) => render(
	// A new id each time so the remembered open/closed state starts fresh.
	<PanelBody title="Panel" id={ `panel-${ panelCount++ }` } { ...props }>
		<span>Controls</span>
	</PanelBody>
)

describe( 'PanelBody', () => {
	beforeEach( () => {
		jest.clearAllMocks()
		useBlockEditContext.mockReturnValue( { name: 'stackable/text' } )
		// true = the sidebar shows the controls for every device (no filtering).
		useResponsiveControlVisibility.mockReturnValue( true )
	} )

	it( 'builds the controls of an open panel right away', () => {
		const { queryByText } = renderPanel( { initialOpen: true } )
		expect( queryByText( 'Controls' ) ).toBeTruthy()
	} )

	it( 'builds the controls of a closed panel in a transition', () => {
		const { queryByText } = renderPanel( { initialOpen: false } )
		expect( queryByText( 'Controls' ) ).toBeNull()
		expect( startTransition ).toHaveBeenCalled()

		runTransitions()
		expect( queryByText( 'Controls' ) ).toBeTruthy()
	} )

	it( 'shows the controls right away when a closed panel is opened before the transition', () => {
		const { queryByText, getByRole } = renderPanel( { initialOpen: false } )
		act( () => {
			getByRole( 'button' ).click()
		} )
		expect( queryByText( 'Controls' ) ).toBeTruthy()
	} )

	it( 'keeps the controls after the panel is closed again', () => {
		const { queryByText, getByRole } = renderPanel( { initialOpen: true } )
		runTransitions()
		act( () => {
			getByRole( 'button' ).click()
		} )
		expect( queryByText( 'Controls' ) ).toBeTruthy()
	} )

	it( 'builds closed panel controls right away while the sidebar filters controls by device', () => {
		// Tablet or mobile preview with responsive editing: panels hide when
		// none of their controls apply, so the controls must be there at once.
		useResponsiveControlVisibility.mockReturnValue( false )
		const { queryByText } = renderPanel( { initialOpen: false } )
		expect( queryByText( 'Controls' ) ).toBeTruthy()
	} )
} )
