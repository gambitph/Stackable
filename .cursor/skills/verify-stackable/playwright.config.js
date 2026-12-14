/**
 * Playwright config for a verification drive.
 *
 * The Playground server is already running (launch.js). This config does not
 * boot another one, and it does not write traces, video, or an HTML report.
 */
const fs = require( 'fs' )
const path = require( 'path' )
const { defineConfig, devices } = require( '@playwright/test' )

const runFile = process.env.VERIFY_RUN ||
	path.join( __dirname, '../../../verification-evidence/current-free.json' )
const run = JSON.parse( fs.readFileSync( runFile, 'utf8' ) )

process.env.WP_BASE_URL = run.baseURL
process.env.WP_PORT = String( run.port )
process.env.STORAGE_STATE_PATH = run.storageState
process.env.VERIFY_EVIDENCE_DIR = run.evidenceDir
process.env.WP_USERNAME = process.env.WP_USERNAME || 'admin'
process.env.WP_PASSWORD = process.env.WP_PASSWORD || 'password'
process.env.STACKABLE_SLUG = process.env.STACKABLE_SLUG || 'stackable/plugin'

const repoRoot = path.resolve( __dirname, '../../..' )

module.exports = defineConfig( {
	testDir: path.join( __dirname, 'drives' ),
	globalSetup: path.join( repoRoot, 'e2e/config/global-setup.js' ),
	fullyParallel: false,
	retries: 0,
	workers: 1,
	timeout: 180_000,
	expect: { timeout: 30_000 },
	reporter: [ [ 'list' ] ],
	use: {
		baseURL: run.baseURL,
		storageState: run.storageState,
		navigationTimeout: 60_000,
		ignoreHTTPSErrors: true,
		trace: 'off',
		video: 'off',
		screenshot: 'off',
		...devices[ 'Desktop Chrome' ],
	},
} )
