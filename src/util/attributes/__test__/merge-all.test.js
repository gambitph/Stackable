import { mergeAll } from '../merge-all'
import deepmerge from 'deepmerge'

// Each case is a list of objects; mergeAll must give exactly what deepmerge.all gives.
const CASES = {
	'flat attributes': [ { a: { type: 'string', default: '' } }, { b: { type: 'number' } }, { a: { default: 'x' } } ],
	'nested objects': [ { a: { b: { c: 1, d: 2 } } }, { a: { b: { c: 3 }, e: 4 } } ],
	'arrays are joined': [ { a: { default: [ 1, { x: 1 } ] } }, { a: { default: [ 2 ] } }, { a: { default: [ 3 ] } } ],
	'array replaced by object and back': [ { a: [ 1 ] }, { a: { b: 1 } }, { a: [ 2 ] } ],
	'falsy values are replaced': [ {
		a: 0, b: '', c: false, d: null,
	}, {
		a: { x: 1 }, b: [ 1 ], c: { y: 2 }, d: { z: 3 },
	} ],
	'object replaced by a string': [ { a: { b: 1 } }, { a: 'text' }, { a: { c: 2 } } ],
	'dates and regexps are not merged': [ { a: new Date( 0 ), b: /x/ }, { a: { c: 1 }, b: { d: 1 } } ],
	'key order is kept': [ { z: 1, a: { y: 1, b: 1 } }, { m: 1, a: { a: 1, y: 2 } }, { z: 2 } ],
	'empty list': [],
}

describe( 'mergeAll', () => {
	Object.entries( CASES ).forEach( ( [ name, objects ] ) => {
		it( `gives the same result as deepmerge.all: ${ name }`, () => {
			const expected = deepmerge.all( objects )
			const result = mergeAll( objects )
			expect( result ).toEqual( expected )
			expect( JSON.stringify( result ) ).toBe( JSON.stringify( expected ) ) // Same key order too.
		} )
	} )

	it( 'does not change or share the given objects', () => {
		const objects = [ { a: { b: { c: 1 } }, list: [ { x: 1 } ] }, { a: { b: { d: 2 } }, list: [ { y: 2 } ] } ]
		const copy = JSON.parse( JSON.stringify( objects ) )
		const result = mergeAll( objects )
		expect( objects ).toEqual( copy )

		result.a.b.c = 99
		result.list[ 0 ].x = 99
		expect( objects[ 0 ].a.b.c ).toBe( 1 )
		expect( objects[ 0 ].list[ 0 ].x ).toBe( 1 )
	} )

	it( 'safely merges an own __proto__ property', () => {
		const objects = [
			JSON.parse( '{"__proto__":{"toString":null}}' ),
		]
		const originalToString = Object.prototype.toString
		let result

		try {
			result = mergeAll( objects )
		} finally {
			// Restore the global prototype if the implementation regresses.
			Object.prototype.toString = originalToString
		}

		expect( Object.prototype.toString ).toBe( originalToString )
		expect( Object.prototype.hasOwnProperty.call( result, '__proto__' ) ).toBe( true )
		expect( result.__proto__ ).toEqual( { toString: null } )
		expect( JSON.stringify( result ) ).toBe( '{"__proto__":{"toString":null}}' )
	} )
} )
