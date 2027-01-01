/**
 * Internal dependencies
 */
import { hasGlobalGhostBorderWidth } from '../block-layout-utils'

describe( 'hasGlobalGhostBorderWidth', () => {
	it( 'is true only when Button Ghost Border Width is saved', () => {
		expect( hasGlobalGhostBorderWidth( {
			'button-ghost-border-width': {
				desktop: {
					top: 5, right: 5, bottom: 5, left: 5,
				},
			},
		} ) ).toBe( true )
	} )

	it( 'is false when ghost width is unset', () => {
		expect( hasGlobalGhostBorderWidth( {} ) ).toBe( false )
		expect( hasGlobalGhostBorderWidth( {
			'button-padding': { desktop: { top: 12 } },
		} ) ).toBe( false )
		expect( hasGlobalGhostBorderWidth( {
			'button-ghost-border-width': {},
		} ) ).toBe( false )
	} )
} )
