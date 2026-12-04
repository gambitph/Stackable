import { getDesktopWidthAttributes, hasDesktopWidths } from '../util'

// Makes column blocks with these attributes.
const columns = ( ...attributes ) => attributes.map( ( attrs, i ) => ( { clientId: `col-${ i }`, attributes: attrs } ) )

describe( 'getDesktopWidthAttributes', () => {
	it( 'returns the width, the number of columns and no wrapping', () => {
		expect( getDesktopWidthAttributes( 25, [ 25, 75 ] ) ).toEqual( {
			columnWidth: 25,
			columnAdjacentCount: 2,
			columnWrapDesktop: false,
		} )
	} )
} )

describe( 'hasDesktopWidths', () => {
	const saved = ( width, count = 3 ) => ( {
		columnWidth: width, columnAdjacentCount: count, columnWrapDesktop: false,
	} )

	it( 'is true when every column already has the widths saved', () => {
		const blocks = columns( saved( 33.33 ), saved( 33.33 ), saved( 33.33 ) )
		expect( hasDesktopWidths( blocks, [ 33.33, 33.33, 33.33 ] ) ).toBe( true )
	} )

	it( 'is false when a width is different', () => {
		const blocks = columns( saved( 66.666, 2 ), saved( 33.333, 2 ) )
		expect( hasDesktopWidths( blocks, [ 66.666, 33.334 ] ) ).toBe( false )
	} )

	it( 'is false when the number of columns saved in a column is different', () => {
		const blocks = columns( saved( 50, 3 ), saved( 50, 3 ) )
		expect( hasDesktopWidths( blocks, [ 50, 50 ] ) ).toBe( false )
	} )

	it( 'is false when a column has wrapping turned on or not saved at all', () => {
		expect( hasDesktopWidths( columns( saved( 50, 2 ), { ...saved( 50, 2 ), columnWrapDesktop: true } ), [ 50, 50 ] ) ).toBe( false )
		// An attribute that isn't saved yet is not the same as `false`.
		expect( hasDesktopWidths( columns( saved( 50, 2 ), { columnWidth: 50, columnAdjacentCount: 2 } ), [ 50, 50 ] ) ).toBe( false )
	} )

	it( 'is false when there are more or fewer columns than widths', () => {
		expect( hasDesktopWidths( columns( saved( 50, 2 ), saved( 50, 2 ) ), [ 50, 50, 50 ] ) ).toBe( false )
		expect( hasDesktopWidths( columns( saved( 50, 2 ), saved( 50, 2 ) ), [ 100 ] ) ).toBe( false )
	} )
} )
