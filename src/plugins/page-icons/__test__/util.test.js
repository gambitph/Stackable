/**
 * Internal dependencies
 */
import { getPageIconId } from '../util'

const makeSvg = n => `<svg viewBox="0 0 24 24"><path d="M${ n } 0h24v24z"/></svg>`

describe( 'getPageIconId', () => {
	it( 'returns the same id for the same icon', () => {
		expect( getPageIconId( makeSvg( 1 ) ) ).toBe( getPageIconId( makeSvg( 1 ) ) )
	} )

	it( 'returns an id that is valid in an HTML id and a url fragment', () => {
		expect( getPageIconId( makeSvg( 1 ) ) ).toMatch( /^stk-page-icons__[a-z0-9]+$/ )
	} )

	it( 'does not collide for many different icons', () => {
		const ids = new Set()
		for ( let i = 0; i < 20000; i++ ) {
			ids.add( getPageIconId( makeSvg( i ) ) )
		}
		expect( ids.size ).toBe( 20000 )
	} )

	it( 'tells apart icons that differ by a single character', () => {
		expect( getPageIconId( makeSvg( 1 ) ) ).not.toBe( getPageIconId( makeSvg( 1 ) + ' ' ) )
	} )
} )
