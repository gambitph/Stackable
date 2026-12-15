/**
 * useDeviceType shares one editor store watcher between all its users, and
 * only re-renders them when the device type changes.
 */
import { act, render } from '@testing-library/react'
import { dispatch, registerStore } from '@wordpress/data'
import { useDeviceType } from '../use-device-type'

// Renders the hook and records every value it returned.
const renders = { first: [], second: [] }
const Test = ( { name } ) => {
	renders[ name ].push( useDeviceType() )
	return null
}

// Any other store, to make editor changes that aren't about the device type.
registerStore( 'test/other', {
	reducer: ( state = 0, action ) => action.type === 'BUMP' ? state + 1 : state,
	actions: { bump: () => ( { type: 'BUMP' } ) },
	selectors: { get: state => state },
} )

describe( 'useDeviceType', () => {
	it( 'returns the device type and re-renders only when it changes', () => {
		const first = render( <Test name="first" /> )
		const second = render( <Test name="second" /> )
		expect( renders.first ).toEqual( [ 'Desktop' ] )

		act( () => {
			dispatch( 'stackable/device-type' ).setDeviceType( 'Tablet' )
		} )
		expect( renders.first ).toEqual( [ 'Desktop', 'Tablet' ] )
		expect( renders.second ).toEqual( [ 'Desktop', 'Tablet' ] )

		// Other editor changes don't re-render.
		act( () => {
			dispatch( 'test/other' ).bump()
		} )
		expect( renders.first ).toEqual( [ 'Desktop', 'Tablet' ] )

		// The watcher stops when nothing uses it, and reads the latest value
		// when used again.
		first.unmount()
		second.unmount()
		act( () => {
			dispatch( 'stackable/device-type' ).setDeviceType( 'Mobile' )
		} )
		render( <Test name="first" /> )
		expect( renders.first[ renders.first.length - 1 ] ).toBe( 'Mobile' )
	} )
} )
