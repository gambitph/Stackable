#!/usr/bin/env node
/**
 * Build the free plugin, start a Playground server on its own port, and
 * leave it running for doctor.js and drive.js.
 */
const { spawnSync } = require( 'child_process' )
const fs = require( 'fs' )
const path = require( 'path' )

delete process.env.PLAYWRIGHT_BROWSERS_PATH

const { repoRoot, evidenceRoot } = require( './lib/repo' )
const {
	allocatePort,
	startServer,
	waitForHttp,
	signalPid,
} = require( './lib/playground' )
const { writeRun } = require( './lib/run-file' )
const { probeEditor } = require( './lib/ready' )
const { checkBuildFreshness, readBuildType } = require( './lib/freshness' )

const stamp = () => new Date().toISOString().replace( /[:.]/g, '-' )

const fail = ( run, message ) => {
	console.error( `VERIFY launch free fail ${ message }` )
	if ( run?.pid ) {
		try {
			signalPid( run.pid, 'SIGTERM' )
		} catch ( error ) {
			// The server may already be gone.
		}
	}
	process.exit( 1 )
}

const main = async () => {
	const evidenceDir = path.join( evidenceRoot(), `${ stamp() }-free` )
	fs.mkdirSync( evidenceDir, { recursive: true } )

	if ( process.env.VERIFY_SKIP_BUILD !== '1' ) {
		const build = spawnSync( 'npm', [ 'run', 'build:e2e' ], {
			cwd: repoRoot,
			stdio: 'inherit',
			env: process.env,
		} )
		if ( build.status !== 0 ) {
			fail( null, 'npm run build:e2e failed' )
		}
	}

	const freshness = checkBuildFreshness()
	if ( ! freshness.ok ) {
		fail( null, freshness.reason )
	}
	if ( readBuildType() !== 'free' ) {
		fail( null, 'STACKABLE_BUILD is not free' )
	}

	const port = await allocatePort( 9420 )
	const logFile = path.join( evidenceDir, 'server.log' )
	const storageState = path.join( evidenceDir, 'auth.json' )
	const php = process.env.WP_PHP_VERSION || '8.2'
	const wp = process.env.WP_VERSION || 'latest'
	const pid = startServer( {
		port,
		mounts: [
			'.:/wordpress/wp-content/plugins/stackable',
			`${ path.join( repoRoot, 'e2e/config/stackable-e2e-mu-plugin.php' ) }:/wordpress/wp-content/mu-plugins/stackable-e2e.php`,
		],
		blueprint: path.join( repoRoot, 'e2e/playground-blueprint.json' ),
		php,
		wp,
		logFile,
	} )

	const run = {
		id: path.basename( evidenceDir ),
		mode: 'free',
		port,
		pid,
		baseURL: `http://127.0.0.1:${ port }`,
		evidenceDir,
		storageState,
		logFile,
		php,
		wp,
		startedAt: new Date().toISOString(),
	}
	writeRun( run )

	try {
		await waitForHttp( port, 180_000 )
	} catch ( error ) {
		fail( run, error.message )
	}

	process.env.WP_BASE_URL = run.baseURL
	process.env.WP_PORT = String( port )
	process.env.STORAGE_STATE_PATH = storageState
	process.env.WP_USERNAME = process.env.WP_USERNAME || 'admin'
	process.env.WP_PASSWORD = process.env.WP_PASSWORD || 'password'
	process.env.STACKABLE_SLUG = process.env.STACKABLE_SLUG || 'stackable/plugin'

	try {
		const globalSetup = require( path.join( repoRoot, 'e2e/config/global-setup.js' ) )
		await globalSetup()
		const ready = await probeEditor( run, false )
		fs.writeFileSync( path.join( evidenceDir, 'ready.json' ), JSON.stringify( ready, null, 2 ) )

		const readyOk = ready.loggedIn &&
			ready.hasColumns &&
			ready.missingBlocks.length === 0 &&
			ready.modeMatches &&
			! ready.licenseOnPage &&
			ready.consoleErrors.length === 0

		if ( ! readyOk ) {
			const detail = {
				loggedIn: ready.loggedIn,
				hasColumns: ready.hasColumns,
				isPro: ready.isPro,
				stackableCount: ready.stackableCount,
				consoleErrorCount: ready.consoleErrors.length,
				consoleErrors: ready.consoleErrors.slice( 0, 8 ),
				licenseOnPage: ready.licenseOnPage,
			}
			fs.writeFileSync( path.join( evidenceDir, 'ready.json' ), JSON.stringify( ready, null, 2 ) )
			console.error( JSON.stringify( detail ) )
			fail( run, 'editor is not ready' )
		}
	} catch ( error ) {
		fail( run, error.message )
	}

	console.log( `VERIFY launch free pass port=${ port } pid=${ pid } evidence=${ evidenceDir }` )
}

main().catch( error => {
	console.error( `VERIFY launch free fail ${ error.message }` )
	process.exit( 1 )
} )
