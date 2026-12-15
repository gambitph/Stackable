import { convertFontSize } from '../convert'

describe( 'convertFontSize', () => {
	it( 'keeps the size when the selected unit is chosen again', () => {
		expect( convertFontSize( '33', 'px', 'px' ) ).toBe( '33' )
		expect( convertFontSize( '1.5', 'em', 'em' ) ).toBe( '1.5' )
		expect( convertFontSize( '1.5', 'rem', 'rem' ) ).toBe( '1.5' )
	} )

	it( 'converts px to em and rem', () => {
		expect( convertFontSize( '42', 'px', 'em' ) ).toBe( '2' )
		expect( convertFontSize( '42', 'px', 'rem' ) ).toBe( '2' )
	} )

	it( 'converts em and rem to px', () => {
		expect( convertFontSize( '2', 'em', 'px' ) ).toBe( '42' )
		expect( convertFontSize( '2', 'rem', 'px' ) ).toBe( '42' )
	} )

	it( 'keeps the size when switching between em and rem', () => {
		expect( convertFontSize( '1.5', 'em', 'rem' ) ).toBe( '1.5' )
		expect( convertFontSize( '1.5', 'rem', 'em' ) ).toBe( '1.5' )
	} )

	it( 'does not change an empty or non numeric size', () => {
		expect( convertFontSize( '', 'px', 'em' ) ).toBe( '' )
		expect( convertFontSize( 'var(--size)', 'px', 'em' ) ).toBe( 'var(--size)' )
	} )
} )
