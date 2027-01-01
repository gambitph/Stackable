/**
 * WP-CLI and site helpers (throwaway php -S + SQLite site).
 */
const { execFileSync, spawn } = require( 'child_process' )
const fs = require( 'fs' )
const path = require( 'path' )

const PHP = process.env.PHP_BIN || 'php'
const WPCLI = process.env.WP_CLI_PHAR || path.join( process.env.HOME, '.local/bin/wp' )

function wp( site, args, opts = {} ) {
	return execFileSync( PHP, [ '-d', 'memory_limit=1G', WPCLI, ...args, '--path=' + site ], {
		encoding: 'utf8', stdio: [ 'ignore', 'pipe', opts.showErrors ? 'inherit' : 'ignore' ], env: process.env,
	} ).trim()
}

// Starts "php -S" for the site (if nothing answers on the port yet).
async function startServer( site, port ) {
	const url = 'http://127.0.0.1:' + port
	let busy = false
	try {
		await fetch( url + '/wp-login.php' )
		busy = true
	} catch ( e ) {}
	if ( busy ) {
		// Something already answers on this port. Reuse it only if it is OUR site
		// (another job may be serving a different site on the same port).
		const home = wp( site, [ 'option', 'get', 'home' ] )
		if ( home.replace( /\/$/, '' ) === url ) {
			return url
		}
		throw new Error( 'Port ' + port + ' is used by another site (' + home + ' is this site). Pick another --port.' )
	}
	const p = spawn( PHP, [ '-d', 'memory_limit=1G', '-d', 'upload_max_filesize=64M', '-d', 'post_max_size=64M', '-S', '127.0.0.1:' + port, '-t', site ], {
		detached: true, stdio: 'ignore', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' },
	} )
	p.unref()
	await new Promise( r => setTimeout( r, 1500 ) )
	return url
}

// Installs a plugin zip into wp-content/plugins/<folder>, replacing whatever is there
// (this is what the WordPress updater does: delete the old folder, unzip the new one).
function installZip( site, zip, folder ) {
	const plugins = path.join( site, 'wp-content/plugins' )
	const tmp = fs.mkdtempSync( path.join( plugins, '.unzip-' ) )
	execFileSync( 'unzip', [ '-q', zip, '-d', tmp ] )
	const root = fs.readdirSync( tmp ).filter( f => ! f.startsWith( '__MACOSX' ) )
	const src = root.length === 1 && fs.statSync( path.join( tmp, root[ 0 ] ) ).isDirectory() ? path.join( tmp, root[ 0 ] ) : tmp
	const dest = path.join( plugins, folder )
	fs.rmSync( dest, { recursive: true, force: true } )
	fs.renameSync( src, dest )
	fs.rmSync( tmp, { recursive: true, force: true } )
	return dest
}

// All stackable_* options, for before/after comparisons.
function dumpSettings( site ) {
	return JSON.parse( wp( site, [ 'option', 'list', '--search=stackable_*', '--format=json', '--fields=option_name,option_value,autoload' ] ) || '[]' )
		.filter( o => ! /_transient|freemius_frontend_cache|activation_date|pro_notice_start_date/.test( o.option_name ) )
		.sort( ( a, b ) => a.option_name.localeCompare( b.option_name ) )
}

function setOption( site, key, value ) {
	if ( value === null ) {
		return wp( site, [ 'option', 'delete', key ] )
	}
	if ( typeof value === 'object' ) {
		return wp( site, [ 'option', 'update', key, JSON.stringify( value ), '--format=json' ] )
	}
	return wp( site, [ 'option', 'update', key, String( value ) ] )
}

module.exports = {
	wp, startServer, installZip, dumpSettings, setOption,
}
