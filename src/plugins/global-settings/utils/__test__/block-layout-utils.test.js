/**
 * Internal dependencies
 */
import { getGhostOverlayBorderStyleCss } from '../block-layout-utils'

describe( 'getGhostOverlayBorderStyleCss', () => {
	it( 'emits overlay border-style only when ghost border width is set', () => {
		const css = getGhostOverlayBorderStyleCss( {
			'button-ghost-border-width': {
				desktop: {
					top: 5, right: 5, bottom: 5, left: 5,
				},
			},
		} )

		expect( css ).toContain( '.is-style-ghost .stk-button::before' )
		expect( css ).toContain( 'border-style:solid' )
		expect( css ).toContain( '--stk-button-ghost-border-width:unset' )
	} )

	it( 'does not change existing ghost buttons when ghost width is unset', () => {
		expect( getGhostOverlayBorderStyleCss( {} ) ).toBe( '' )
		expect( getGhostOverlayBorderStyleCss( {
			'button-padding': { desktop: { top: 12 } },
		} ) ).toBe( '' )
		expect( getGhostOverlayBorderStyleCss( {
			'button-ghost-border-width': {},
		} ) ).toBe( '' )
	} )
} )
