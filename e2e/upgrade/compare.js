/* eslint-disable no-console -- command line tool: progress output is intended */
/**
 * Step 3: pair screenshots by file name and diff them with pixelmatch.
 * Usage: node compare.js <old-dir> <new-dir> <out-dir> [--fail-above=0.1]
 * Writes <out-dir>/summary.json, <out-dir>/summary.md and, for every pair that differs,
 * <out-dir>/<name>.side.png (old | new | diff) plus <name>.crop.png (just the changed area).
 */
const fs = require( 'fs' )
const path = require( 'path' )
const { PNG } = require( 'pngjs' )
const pixelmatch = require( 'pixelmatch' )

const [ , , A, B, OUT, ...flags ] = process.argv
// --common: only compare shots present in both folders (for partial captures such as compat runs).
const COMMON = flags.includes( '--common' )
const FAIL_ABOVE = parseFloat( ( flags.find( f => f.startsWith( '--fail-above=' ) ) || '=0.1' ).split( '=' )[ 1 ] ) // percent
fs.mkdirSync( OUT, { recursive: true } )

const read = f => PNG.sync.read( fs.readFileSync( f ) )
// Copies an image onto a bigger canvas (grey fill) so two different sizes can be compared.
function pad( img, w, h ) {
	if ( img.width === w && img.height === h ) {
		return img
	}
	const out = new PNG( { width: w, height: h } )
	out.data.fill( 200 )
	PNG.bitblt( img, out, 0, 0, img.width, img.height, 0, 0 )
	return out
}
function sideBySide( imgs, y0 = 0, h = null ) {
	const H = h || imgs[ 0 ].height
	const gap = 12
	const out = new PNG( { width: imgs.reduce( ( s, i ) => s + i.width, 0 ) + ( gap * ( imgs.length - 1 ) ), height: H } )
	out.data.fill( 255 )
	let x = 0
	for ( const i of imgs ) {
		PNG.bitblt( i, out, 0, y0, i.width, H, x, 0 )
		x += i.width + gap
	}
	return out
}

const rows = []
const names = fs.readdirSync( A ).filter( f => f.endsWith( '.png' ) ).sort()
for ( const f of names ) {
	const name = f.replace( /\.png$/, '' )
	if ( ! fs.existsSync( path.join( B, f ) ) ) {
		if ( ! COMMON ) {
			rows.push( { name, status: 'MISSING_IN_NEW' } )
		}
		continue
	}
	const a = read( path.join( A, f ) )
	const b = read( path.join( B, f ) )
	const w = Math.max( a.width, b.width )
	const h = Math.max( a.height, b.height )
	const pa = pad( a, w, h ),
		pb = pad( b, w, h )
	const diff = new PNG( { width: w, height: h } )
	const n = pixelmatch( pa.data, pb.data, diff.data, w, h, { threshold: 0.1, includeAA: false } )
	const pct = 100 * n / ( w * h )
	const sizeChanged = a.width !== b.width || a.height !== b.height
	const row = {
		name, diffPct: +pct.toFixed( 3 ), size: a.width + 'x' + a.height + ( sizeChanged ? ' -> ' + b.width + 'x' + b.height : '' ), status: pct <= FAIL_ABOVE && ! sizeChanged ? 'PASS' : 'DIFF',
	}
	if ( n > 0 ) {
		// Bounding box of the changed pixels (pixelmatch paints them red).
		let maxY = 0
		let minY = h
		for ( let y = 0; y < h; y++ ) {
			for ( let x = 0; x < w; x++ ) {
				const i = ( ( y * w ) + x ) * 4
				if ( diff.data[ i ] === 255 && diff.data[ i + 1 ] === 0 ) {
					if ( y < minY ) {
						minY = y
					}
					if ( y > maxY ) {
						maxY = y
					}
				}
			}
		}
		row.changedRows = minY + '-' + maxY
		if ( row.status === 'DIFF' ) {
			fs.writeFileSync( path.join( OUT, name + '.side.png' ), PNG.sync.write( sideBySide( [ pa, pb, diff ] ) ) )
			const y0 = Math.max( 0, minY - 40 )
			const ch = Math.min( h - y0, Math.max( 200, maxY - minY + 80 ), 1600 )
			fs.writeFileSync( path.join( OUT, name + '.crop.png' ), PNG.sync.write( sideBySide( [ pa, pb ], y0, ch ) ) )
		}
	}
	rows.push( row )
}
for ( const f of fs.readdirSync( B ).filter( f => f.endsWith( '.png' ) ) ) {
	if ( ! names.includes( f ) && ! COMMON ) {
		rows.push( { name: f.replace( /\.png$/, '' ), status: 'NEW_ONLY' } )
	}
}
const counts = rows.reduce( ( c, r ) => ( { ...c, [ r.status ]: ( c[ r.status ] || 0 ) + 1 } ), {} )
fs.writeFileSync( path.join( OUT, 'summary.json' ), JSON.stringify( {
	old: A, new: B, failAbovePct: FAIL_ABOVE, counts, rows,
}, null, 1 ) )
const md = [ '# ' + path.basename( A ) + ' vs ' + path.basename( B ), '', JSON.stringify( counts ), '', '| Shot | Status | Diff % | Size | Changed rows |', '|---|---|---|---|---|' ]
rows.forEach( r => md.push( '| ' + [ r.name, r.status, r.diffPct ?? '', r.size ?? '', r.changedRows ?? '' ].join( ' | ' ) + ' |' ) )
fs.writeFileSync( path.join( OUT, 'summary.md' ), md.join( '\n' ) + '\n' )
console.log( JSON.stringify( counts ) )
