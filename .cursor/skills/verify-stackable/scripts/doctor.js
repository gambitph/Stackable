#!/usr/bin/env node
/**
 * Read-only check that the current free run is worth driving.
 */
const fs = require( 'fs' )
const path = require( 'path' )

delete process.env.PLAYWRIGHT_BROWSERS_PATH

const { readCurrent } = require( './lib/run-file' )
const { checkBuildFreshness, readBuildType } = require( './lib/freshness' )
const { portOwnedByRun } = require( './lib/ownership' )
const { probeEditor } = require( './lib/ready' )

const main = async () => {
	const run = readCurrent( 'free' )
	const report = {
		mode: run.mode,
		port: run.port,
		pid: run.pid,
		buildType: readBuildType(),
		freshness: checkBuildFreshness(),
		ownership: portOwnedByRun( run ),
	}

	// Playground snapshots the plugin at boot. A later edition build rewrites
	// plugin.php on disk and does not change this server. Mode is the live editor.
	report.diskBuildType = report.buildType
	report.editor = await probeEditor( run, false )
	report.buildType = report.editor.isPro ? 'premium' : 'free'
	report.buildTypeOk = report.editor.modeMatches
	report.consoleErrorCount = report.editor.consoleErrors.length
	report.ok = report.buildTypeOk &&
		report.freshness.ok &&
		report.ownership.ok &&
		report.editor.loggedIn &&
		report.editor.hasColumns &&
		report.editor.missingBlocks.length === 0 &&
		report.editor.modeMatches &&
		! report.editor.licenseOnPage &&
		report.consoleErrorCount === 0

	fs.writeFileSync( path.join( run.evidenceDir, 'doctor.json' ), JSON.stringify( report, null, 2 ) )

	if ( ! report.ok ) {
		console.error( `VERIFY doctor free fail port=${ run.port } consoleErrors=${ report.consoleErrorCount } build=${ report.buildType }` )
		process.exit( 1 )
	}

	console.log( `VERIFY doctor free pass port=${ run.port } blocks=${ report.editor.stackableCount } build=${ report.buildType }` )
}

main().catch( error => {
	console.error( `VERIFY doctor free fail ${ error.message }` )
	process.exit( 1 )
} )
