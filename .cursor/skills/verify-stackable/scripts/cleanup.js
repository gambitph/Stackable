#!/usr/bin/env node
/**
 * Stop the Playground process this free run started.
 * Leaves verification-evidence/ in place.
 */
const { cleanupRun } = require( './lib/cleanup-run' )

cleanupRun( 'free' ).then( record => {
	console.log( `VERIFY cleanup free pass evidence=${ record.evidenceDir }` )
} ).catch( error => {
	console.error( `VERIFY cleanup free fail ${ error.message }` )
	process.exit( 1 )
} )
