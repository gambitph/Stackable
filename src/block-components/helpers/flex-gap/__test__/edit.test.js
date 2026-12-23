import { render, screen } from '@testing-library/react'
import { FlexGapControls } from '../edit'

jest.mock( '~stackable/components', () => ( {
	AdvancedRangeControl: ( { attribute, label } ) => <div data-testid={ attribute }>{ label }</div>,
} ) )

jest.mock( '~stackable/hooks', () => ( {
	useBlockLayoutDefaults: () => ( { getPlaceholder: () => '' } ),
} ) )

describe( 'FlexGapControls', () => {
	it( 'uses optional labels without changing the defaults', () => {
		const { rerender } = render( <FlexGapControls /> )

		expect( screen.getByTestId( 'columnGap' ) ).toHaveTextContent( 'Column Gap' )
		expect( screen.getByTestId( 'rowGap' ) ).toHaveTextContent( 'Row Gap' )

		rerender( <FlexGapControls columnGapLabel="Item Column Gap" rowGapLabel="Item Row Gap" /> )

		expect( screen.getByTestId( 'columnGap' ) ).toHaveTextContent( 'Item Column Gap' )
		expect( screen.getByTestId( 'rowGap' ) ).toHaveTextContent( 'Item Row Gap' )
	} )
} )
