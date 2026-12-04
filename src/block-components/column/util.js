import { sum } from 'lodash'

/**
 * Gets the row of each column based on their width values. When the width
 * values surpass 100, then the next column collapses down. e.g. [ 30, 40, 50 ]
 * returns [ 1, 1, 2 ], which means:
 * - The 1st column is on the 1st row
 * - The 2nd column is on the 1st row
 * - The 3rd column is on the 2nd row
 *
 * @param {Array} widths Array of width values, e.g. [ 33.33, 33.33, 33.33 ]
 * @return {Array} An array containing the row number of each column.
 */
export const getRowsFromColumns = widths => {
	const columnRows = []
	widths.reduce( ( columnCounts, width ) => {
		const lastTotalWidth = sum( columnCounts[ columnCounts.length - 1 ] )
		if ( lastTotalWidth + width > 100 ) {
			columnCounts.push( [ width ] )
		} else {
			columnCounts[ columnCounts.length - 1 ].push( width )
		}
		columnRows.push( columnCounts.length )
		return columnCounts
	}, [ [] ] )

	return columnRows
}

/**
 * The width attributes that are saved in each column when the columns don't
 * wrap on desktop (see `onChangeDesktop`).
 *
 * @param {number} width The width of the column, e.g. 33.33
 * @param {Array} widths The widths of all the columns, e.g. [ 33.33, 33.33, 33.33 ]
 * @return {Object} The attributes to save in the column
 */
export const getDesktopWidthAttributes = ( width, widths ) => ( {
	columnWidth: width,
	columnAdjacentCount: widths.length,
	columnWrapDesktop: false,
} )

/**
 * Checks if the columns already have these desktop widths saved, so we can
 * skip saving the same values again. (Saving makes the editor update even
 * when nothing changed.)
 *
 * @param {Array} columns The column blocks, e.g. the innerBlocks of a Columns block
 * @param {Array} widths The widths of all the columns, e.g. [ 33.33, 33.33, 33.33 ]
 * @return {boolean} True if every column already has the width attributes
 */
export const hasDesktopWidths = ( columns, widths ) => {
	if ( columns.length !== widths.length ) {
		return false
	}
	return widths.every( ( width, i ) => {
		const attributes = getDesktopWidthAttributes( width, widths )
		return Object.keys( attributes ).every( name => columns[ i ].attributes[ name ] === attributes[ name ] )
	} )
}
