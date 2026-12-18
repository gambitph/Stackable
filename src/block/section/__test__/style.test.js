/**
 * Internal dependencies
 */
import { prependCSSClass, getUniqueBlockClass } from '~stackable/util'
import blockStyles from '../style'

describe( 'Section spacing styles', () => {
	it( 'does not apply outer Section spacing to a nested Section inner wrapper', () => {
		const uniqueClass = getUniqueBlockClass( 'outer1' )
		const spacingStyles = Object.values( blockStyles.getBlockStyles( [ 'containerSpacing' ] ) )
			.filter( style => style && typeof style.selector === 'string' && style.selector.includes( 'stk-section-inner' ) )

		expect( spacingStyles.length ).toBeGreaterThan( 0 )

		spacingStyles.forEach( style => {
			const compiled = prependCSSClass( style.selector, uniqueClass, uniqueClass )

			// Unique container class of this block, then its own inner wrapper.
			expect( compiled ).toBe( `.${ uniqueClass }-container > .stk-section-inner` )

			// A descendant `.stk-section-inner` would also match a Section nested inside.
			expect( compiled ).not.toBe( `.${ uniqueClass } .stk-section-inner` )
			expect( compiled ).not.toContain( `.${ uniqueClass } .stk-container` )
		} )
	} )
} )
