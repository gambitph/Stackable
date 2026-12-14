#!/usr/bin/env node
/**
 * Drive one free feature against the Playground this run started.
 *
 * Usage: node .cursor/skills/verify-stackable/scripts/drive.js <feature-id>
 */
const { spawnSync } = require( 'child_process' )
const path = require( 'path' )

delete process.env.PLAYWRIGHT_BROWSERS_PATH

const { readCurrent } = require( './lib/run-file' )
const { repoRoot } = require( './lib/repo' )

const feature = process.argv[ 2 ]
if ( ! feature || ! /^[a-z0-9-]+$/.test( feature ) ) {
	console.error( 'Usage: drive.js <feature-id>' )
	process.exit( 1 )
}

const run = readCurrent( 'free' )
const spec = path.join( __dirname, '../drives', `${ feature }.spec.ts` )
const config = path.join( __dirname, '../playwright.config.js' )

const env = {
	...process.env,
	WP_BASE_URL: run.baseURL,
	WP_PORT: String( run.port ),
	STORAGE_STATE_PATH: run.storageState,
	VERIFY_EVIDENCE_DIR: run.evidenceDir,
	VERIFY_RUN: path.join( run.evidenceDir, 'run.json' ),
	WP_USERNAME: process.env.WP_USERNAME || 'admin',
	WP_PASSWORD: process.env.WP_PASSWORD || 'password',
	STACKABLE_SLUG: process.env.STACKABLE_SLUG || 'stackable/plugin',
}
delete env.PLAYWRIGHT_BROWSERS_PATH

const result = spawnSync( 'npx', [
	'playwright',
	'test',
	'--config',
	config,
	'--reporter=list',
	spec,
], {
	cwd: repoRoot,
	stdio: 'inherit',
	env,
} )

const summary = spawnSync( process.execPath, [
	path.join( __dirname, 'print-summary.js' ),
	feature,
	'free',
], {
	cwd: repoRoot,
	stdio: 'inherit',
	env,
} )

process.exit( result.status || summary.status || 0 )
