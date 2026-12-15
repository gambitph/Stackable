#!/usr/bin/env node
/**
 * Print pass/fail and the summary.json values for one feature.
 * Does not open screenshots.
 */
const fs = require( 'fs' )
const path = require( 'path' )
const { readCurrent } = require( './lib/run-file' )

const feature = process.argv[ 2 ]
const mode = process.argv[ 3 ] || 'free'

if ( ! feature ) {
	console.error( 'Usage: print-summary.js <feature-id> [free|premium]' )
	process.exit( 1 )
}

const run = readCurrent( mode )
const file = path.join( run.evidenceDir, feature, 'summary.json' )
if ( ! fs.existsSync( file ) ) {
	console.error( `VERIFY summary ${ mode } ${ feature } fail missing summary.json` )
	process.exit( 1 )
}

const summary = JSON.parse( fs.readFileSync( file, 'utf8' ) )
console.log( `VERIFY summary ${ mode } ${ feature } ${ summary.status }` )
console.log( JSON.stringify( summary.values || {} ) )
process.exit( summary.status === 'pass' ? 0 : 1 )
