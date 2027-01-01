/* eslint-disable no-console -- command line tool: progress output is intended */
// Compares each dsflash shot with the "before" shot of the same page (same version).
const fs = require( 'fs' )
const path = require( 'path' )
const { PNG } = require( 'pngjs' )
const pm = require( 'pixelmatch' )
const dir = process.argv[ 2 ]
const files = fs.readdirSync( dir ).filter( f => f.startsWith( 'dsflash-' ) && f.endsWith( '.png' ) )
const out = []
for ( const f of files.filter( f => f.includes( '-0-before' ) ) ) {
	const slug = f.replace( 'dsflash-', '' ).replace( '-0-before.png', '' )
	const a = PNG.sync.read( fs.readFileSync( path.join( dir, f ) ) )
	for ( const g of files.filter( g => g.startsWith( 'dsflash-' + slug + '-' ) && g !== f ) ) {
		const b = PNG.sync.read( fs.readFileSync( path.join( dir, g ) ) )
		if ( a.width !== b.width || a.height !== b.height ) {
			out.push( g + ': size ' + a.width + 'x' + a.height + ' -> ' + b.width + 'x' + b.height )
			continue
		}
		const d = new PNG( { width: a.width, height: a.height } )
		const n = pm( a.data, b.data, d.data, a.width, a.height, { threshold: 0.1 } )
		out.push( g + ': ' + ( 100 * n / ( a.width * a.height ) ).toFixed( 3 ) + '%' )
		if ( n ) {
			fs.writeFileSync( path.join( dir, g.replace( '.png', '.diff.png' ) ), PNG.sync.write( d ) )
		}
	}
}
console.log( out.join( '\n' ) )
