/**
 * Internal dependencies
 */
import { areHeadingsUpToDate } from '../util'

const heading = ( content, extra = {} ) => ( {
	content, level: 2, anchor: content, clientId: `id-${ content }`, tag: 2, ...extra,
} )

describe( 'areHeadingsUpToDate', () => {
	it( 'is true when the editor headings are shown and saved', () => {
		expect( areHeadingsUpToDate( [ heading( 'a' ) ], [ heading( 'a' ) ], [ heading( 'a' ) ] ) ).toBe( true )
	} )

	it( 'is false when a heading was added, removed or edited', () => {
		const shown = [ heading( 'a' ) ]
		expect( areHeadingsUpToDate( [ heading( 'a' ), heading( 'b' ) ], shown, shown ) ).toBe( false )
		expect( areHeadingsUpToDate( [], shown, shown ) ).toBe( false )
		expect( areHeadingsUpToDate( [ heading( 'a2' ) ], shown, shown ) ).toBe( false )
		expect( areHeadingsUpToDate( [ heading( 'a', { level: 3 } ) ], shown, shown ) ).toBe( false )
	} )

	it( 'is false when the saved headings are different from the shown ones (e.g. after an undo)', () => {
		expect( areHeadingsUpToDate( [ heading( 'a' ) ], [ heading( 'a' ) ], [ heading( 'old' ) ] ) ).toBe( false )
	} )

	it( 'is false when a heading was hidden or given custom text', () => {
		const shown = [ heading( 'a' ) ]
		expect( areHeadingsUpToDate( [ heading( 'a', { isExcluded: true } ) ], shown, shown ) ).toBe( false )
		expect( areHeadingsUpToDate( [ heading( 'a', { customContent: 'A' } ) ], shown, shown ) ).toBe( false )
	} )
} )
