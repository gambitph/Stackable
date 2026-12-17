#!/usr/bin/env node
/* eslint-disable no-console -- command line tool: progress output is intended */
/**
 * Stackable upgrade visual check: old build -> new build on a throwaway WordPress site.
 *
 * node run.js <step> [--options]
 *
 * Steps (run "all" or one at a time; each step reads/writes <work>/state.json):
 *   setup      Copy a WordPress folder (SQLite drop-in) to <work>/site, fresh install, start php -S,
 *              install + activate the OLD zip, (optionally) activate a license, import the design system.
 *   seed       Create the content fixture in the OLD editor (seed.js) and record settings.
 *   capture    Screenshot everything: --label=old|new|... (capture.js)
 *   upgrade    Replace the plugin files with the NEW zip (like the WP updater), load wp-admin once, record settings.
 *   compat     For each option in lib/config.js, flip it, screenshot pages, compare, restore.
 *   defaults   Fresh install of the NEW zip in a second site, to compare default settings with the upgraded site.
 *   compare    Pixel diffs: old vs new (and old vs old2 = noise floor, if captured).
 *   snapshot   Save the seeded old-version site (database, uploads, plugin) to <work>/snapshot-seeded.
 *              "seed" does this automatically.
 *   restore    Put the seeded old-version snapshot back (instead of running setup + seed again),
 *              for example to test another NEW zip against the same old content.
 *   report     Write <work>/REPORT.md from all the summaries.
 *
 * Speed options:
 *   --quick           Only the "pages" part (editor + frontend of every page), no compat runs, no
 *                     fresh-install defaults. Good for a fast first look (a few minutes).
 *   --parts=LIST      Capture only these parts: pages,responsive,surfaces,admin,site,dsflash
 *   --editor-only     Skip every frontend screenshot (editor, sidebars, modals and admin only).
 *   --noise           Also capture the old version a second time (label old2) to measure how much
 *                     screenshots differ between two identical runs. Off by default.
 *   --reuse-snapshot  With "all": restore the snapshot instead of setup + seed when one exists.
 *   --compat=none     Skip the compatibility option runs (same as --quick does).
 *
 * Options:
 *   --work=DIR          Output folder (default ./work)
 *   --wp=DIR            A WordPress folder with the SQLite drop-in (wp-content/db.php + sqlite plugin)
 *   --old=ZIP --new=ZIP Plugin zips (production builds)
 *   --folder=NAME       Plugin folder name (default: stackable-ultimate-gutenberg-blocks-premium)
 *   --port=N            php -S port (default 8994)
 *   --license-env=NAME  Env var holding a Premium license key; activated through the plugin itself. Never printed.
 *   --mock-premium      Instead of a license, install the e2e mock-premium mu-plugin (only works for builds
 *                       that read the stackable_license option, i.e. 3.21.0+).
 *   --theme=SLUG        Theme (default twentytwentyfive)
 */
const fs = require( 'fs' )
const path = require( 'path' )
const { execFileSync } = require( 'child_process' )
const {
	wp, startServer, installZip, dumpSettings, setOption,
} = require( './lib/wp' )
const { COMPAT_OPTIONS, SURFACES } = require( './lib/config' )
const { settingsDiff, collectIssues } = require( './lib/report' )

const args = Object.fromEntries( process.argv.slice( 3 ).map( a => a.replace( /^--/, '' ).split( '=' ) ).map( ( [ k, v ] ) => [ k, v ?? true ] ) )
let step = process.argv[ 2 ] || 'help'
const QUICK = !! args.quick
const EDITOR_ONLY = !! args[ 'editor-only' ]
const ALL_PARTS = 'pages,responsive,surfaces,admin,site'
const PARTS = args.parts || ( QUICK ? 'pages' : ALL_PARTS )
const WORK = path.resolve( args.work || './work' )
const SITE = path.join( WORK, 'site' )
const FOLDER = args.folder || 'stackable-ultimate-gutenberg-blocks-premium'
const PORT = args.port || 8994
const BASE = 'http://127.0.0.1:' + PORT
const STATE = path.join( WORK, 'state.json' )

const state = fs.existsSync( STATE ) ? JSON.parse( fs.readFileSync( STATE, 'utf8' ) ) : {}
const save = () => fs.writeFileSync( STATE, JSON.stringify( state, null, 1 ) )
// Runs a child script and records how long it took, so slow steps are easy to spot.
const timings = []
const node = ( script, ...a ) => {
	const start = Date.now()
	execFileSync( process.execPath, [ path.join( __dirname, script ), ...a ], { stdio: 'inherit', env: { ...process.env, UPGRADE_CHECK_EDITOR_ONLY: EDITOR_ONLY ? '1' : '' } } )
	timings.push( { step: script.replace( '.js', '' ) + ' ' + ( path.basename( String( a[ 1 ] || '' ) ) ), seconds: Math.round( ( Date.now() - start ) / 100 ) / 10 } )
}
const log = ( ...m ) => console.log( '[upgrade-check]', ...m )

function activateLicense( site ) {
	if ( args[ 'mock-premium' ] ) {
		fs.mkdirSync( path.join( site, 'wp-content/mu-plugins' ), { recursive: true } )
		fs.copyFileSync( path.join( __dirname, 'fixtures/stackable-e2e-mock-premium.php' ), path.join( site, 'wp-content/mu-plugins/stackable-e2e-mock-premium.php' ) )
		return 'mock'
	}
	if ( ! args[ 'license-env' ] ) {
		return 'none'
	}
	// The key is read inside PHP from the environment, so it never appears in a command line or log.
	const php = '$k = getenv( "' + args[ 'license-env' ] + '" ); if ( ! $k ) { echo "nokey"; return; } wp_set_current_user( 1 );' +
		'if ( class_exists( "Stackable_Freemius_License" ) ) { $r = Stackable_Freemius_License::get_instance()->activate( $k ); echo is_wp_error( $r ) ? "error" : "ok"; }' +
		'else { $r = sugb_fs()->activate_migrated_license( $k ); echo ! empty( $r["success"] ) ? "ok" : "error"; }'
	return wp( site, [ 'eval', php ] )
}

const isPremium = site => wp( site, [ 'eval', 'echo ( function_exists( "sugb_fs" ) && sugb_fs()->can_use_premium_code() ) ? "premium" : "free";' ] )

function freshSite( dir ) {
	fs.rmSync( dir, { recursive: true, force: true } )
	fs.mkdirSync( dir, { recursive: true } )
	execFileSync( 'sh', [ '-c', 'cd "$0" && tar --exclude=./wp-content/database --exclude=./wp-content/uploads --exclude="./wp-content/plugins/stackable*" -cf - . | tar -xf - -C "$1"', args.wp, dir ] )
	fs.mkdirSync( path.join( dir, 'wp-content/uploads' ), { recursive: true } )
	// Let Design Library images be sideloaded from the Stackable CDN on boxes where DNS maps to reserved ranges.
	fs.mkdirSync( path.join( dir, 'wp-content/mu-plugins' ), { recursive: true } )
	fs.copyFileSync( path.join( __dirname, 'fixtures/allow-design-library-cdn.php' ), path.join( dir, 'wp-content/mu-plugins/allow-design-library-cdn.php' ) )
	// A copied test site may carry the e2e mock-premium mu-plugin; it would hide license migration problems.
	if ( ! args[ 'mock-premium' ] ) {
		fs.rmSync( path.join( dir, 'wp-content/mu-plugins/stackable-e2e-mock-premium.php' ), { force: true } )
	}
}

// php -S workers can keep serving the replaced plugin files from before the swap
// (seen once: every request returned "critical error" until the server was restarted).
async function restartServer( site, port ) {
	try {
		require( 'child_process' ).execFileSync( 'pkill', [ '-f', '--', PHP_SERVER_PATTERN( port ) ] )
	} catch ( e ) {}
	await new Promise( res => setTimeout( res, 1000 ) )
	await startServer( site, port )
}
const PHP_SERVER_PATTERN = port => '-S 127.0.0.1:' + port + ' '

const SNAP = path.join( WORK, 'snapshot-seeded' )
const DB_DIR = path.join( 'wp-content', 'database' )

// Saves everything that makes up the seeded old-version site: the SQLite database, uploads,
// the old plugin files and the list of seeded pages. Small (a few MB), so restoring is quick.
function snapshot() {
	fs.rmSync( SNAP, { recursive: true, force: true } )
	fs.mkdirSync( SNAP, { recursive: true } )
	fs.cpSync( path.join( SITE, DB_DIR ), path.join( SNAP, 'database' ), { recursive: true } )
	fs.cpSync( path.join( SITE, 'wp-content/uploads' ), path.join( SNAP, 'uploads' ), { recursive: true } )
	fs.cpSync( path.join( SITE, 'wp-content/plugins', FOLDER ), path.join( SNAP, 'plugin' ), { recursive: true } )
	for ( const f of [ 'pages.json', 'seed-report.json', 'settings.json' ] ) {
		const src = path.join( WORK, 'old', f )
		if ( fs.existsSync( src ) ) {
			fs.copyFileSync( src, path.join( SNAP, f ) )
		}
	}
	fs.writeFileSync( path.join( SNAP, 'state.json' ), JSON.stringify( state, null, 1 ) )
	log( 'saved seeded snapshot to', SNAP )
}

// Restores the seeded old-version site from the snapshot. Old screenshots are NOT part of the
// snapshot: capture the "old" label again after restoring if the old version changed.
async function restore() {
	if ( ! fs.existsSync( path.join( SNAP, 'database' ) ) ) {
		throw new Error( 'No snapshot in ' + SNAP + '. Run setup + seed first.' )
	}
	for ( const [ from, to ] of [ [ 'database', DB_DIR ], [ 'uploads', 'wp-content/uploads' ], [ 'plugin', path.join( 'wp-content/plugins', FOLDER ) ] ] ) {
		const dest = path.join( SITE, to )
		fs.rmSync( dest, { recursive: true, force: true } )
		fs.cpSync( path.join( SNAP, from ), dest, { recursive: true } )
	}
	fs.mkdirSync( path.join( WORK, 'old' ), { recursive: true } )
	for ( const f of [ 'pages.json', 'seed-report.json', 'settings.json' ] ) {
		if ( fs.existsSync( path.join( SNAP, f ) ) ) {
			fs.copyFileSync( path.join( SNAP, f ), path.join( WORK, 'old', f ) )
		}
	}
	Object.assign( state, JSON.parse( fs.readFileSync( path.join( SNAP, 'state.json' ), 'utf8' ) ) )
	await restartServer( SITE, PORT )
	save()
	log( 'restored seeded snapshot; old version', state.oldVersion, state.oldPlan )
}

async function main() {
	const t0 = Date.now()
	fs.mkdirSync( WORK, { recursive: true } )
	if ( step === 'all' && args[ 'reuse-snapshot' ] && fs.existsSync( path.join( SNAP, 'database' ) ) ) {
		await restore()
		step = 'all-from-snapshot'
	}
	if ( step === 'setup' || step === 'all' ) {
		freshSite( SITE )
		wp( SITE, [ 'core', 'install', '--url=' + BASE, '--title=Upgrade check', '--admin_user=admin', '--admin_password=admin123', '--admin_email=a@example.com', '--skip-email' ] )
		wp( SITE, [ 'theme', 'activate', args.theme || 'twentytwentyfive' ] )
		installZip( SITE, args.old, FOLDER )
		await startServer( SITE, PORT ) // fails early if the port belongs to another site
		wp( SITE, [ 'plugin', 'activate', FOLDER ] )
		state.oldVersion = wp( SITE, [ 'eval', 'echo STACKABLE_VERSION;' ] )
		state.license = activateLicense( SITE )
		state.oldPlan = isPremium( SITE )
		// Design system (colors, typography, spacing, schemes, block styles) and "tours already seen".
		const ds = JSON.parse( fs.readFileSync( path.join( __dirname, 'fixtures/design-system-options.json' ), 'utf8' ) )
		Object.entries( ds ).forEach( ( [ k, v ] ) => setOption( SITE, k, v ) )
		setOption( SITE, 'stackable_guided_tour_states', JSON.parse( fs.readFileSync( path.join( __dirname, 'fixtures/tours-seen.json' ), 'utf8' ) ) )
		await startServer( SITE, PORT )
		save()
		log( 'old', state.oldVersion, state.oldPlan, 'license:', state.license )
	}
	if ( step === 'seed' || step === 'all' ) {
		node( 'seed.js', BASE, path.join( WORK, 'old' ) )
		fs.writeFileSync( path.join( WORK, 'old/settings.json' ), JSON.stringify( dumpSettings( SITE ), null, 1 ) )
		snapshot()
	}
	if ( step === 'snapshot' ) {
		snapshot()
	}
	if ( step === 'restore' ) {
		await restore()
	}
	if ( step === 'capture' || step === 'all' || step === 'all-from-snapshot' ) {
		const labels = step !== 'capture' ? ( args.noise ? [ 'old', 'old2' ] : [ 'old' ] ) : [ args.label ]
		for ( const l of labels ) {
			node( 'capture.js', BASE, path.join( WORK, l ), path.join( WORK, 'old/pages.json' ), PARTS )
		}
	}
	if ( step === 'upgrade' || step === 'all' || step === 'all-from-snapshot' ) {
		installZip( SITE, args.new, FOLDER )
		await restartServer( SITE, PORT )
		// The first request after an update runs Stackable's upgrade hooks (as on a real site).
		await fetch( BASE + '/wp-login.php' )
		await fetch( BASE + '/' )
		wp( SITE, [ 'eval', 'do_action( "admin_init" );' ] )
		state.newVersion = wp( SITE, [ 'eval', 'echo STACKABLE_VERSION;' ] )
		state.newPlan = isPremium( SITE )
		fs.mkdirSync( path.join( WORK, 'new' ), { recursive: true } )
		fs.writeFileSync( path.join( WORK, 'new/settings.json' ), JSON.stringify( dumpSettings( SITE ), null, 1 ) )
		save()
		log( 'upgraded to', state.newVersion, state.newPlan )
		if ( step !== 'upgrade' ) {
			node( 'capture.js', BASE, path.join( WORK, 'new' ), path.join( WORK, 'old/pages.json' ), PARTS )
		}
	}
	if ( step === 'compare' || step === 'all' || step === 'all-from-snapshot' ) {
		node( 'compare.js', path.join( WORK, 'old' ), path.join( WORK, 'new' ), path.join( WORK, 'diff-old-new' ) )
		if ( fs.existsSync( path.join( WORK, 'old2' ) ) ) {
			node( 'compare.js', path.join( WORK, 'old' ), path.join( WORK, 'old2' ), path.join( WORK, 'diff-noise' ) )
		}
	}
	if ( step === 'compat' || ( ( step === 'all' || step === 'all-from-snapshot' ) && ! QUICK && args.compat !== 'none' ) ) {
		const only = args.only ? args.only.split( ',' ) : null
		state.compat = state.compat || {}
		for ( const o of COMPAT_OPTIONS ) {
			if ( only && ! only.includes( o.key ) ) {
				continue
			}
			// "option get" fails when the option was never saved. Missing is not the same as
			// a saved empty string (empty can mean "off", e.g. stackable_optimize_inline_css).
			let before = ''
			let existed = false
			try {
				before = wp( SITE, [ 'option', 'get', o.key ] ).trim()
				existed = true
			} catch ( e ) {}
			const flipped = before && before !== '0' && before !== 'false' ? o.off : o.on
			setOption( SITE, o.key, flipped )
			const label = 'compat-' + o.key + '-' + ( flipped ? 'on' : 'off' )
			node( 'capture.js', BASE, path.join( WORK, label ), path.join( WORK, 'old/pages.json' ), 'pages' )
			node( 'compare.js', path.join( WORK, 'new' ), path.join( WORK, label ), path.join( WORK, 'diff-new-vs-' + label ), '--common' )
			node( 'compare.js', path.join( WORK, 'old' ), path.join( WORK, label ), path.join( WORK, 'diff-old-vs-' + label ), '--common' )
			setOption( SITE, o.key, existed ? before : null )
			state.compat[ o.key ] = {
				label: o.label, upgradedValue: existed ? before : null, tested: flipped,
			}
			save()
		}
	}
	if ( step === 'defaults' || ( ( step === 'all' || step === 'all-from-snapshot' ) && ! QUICK ) ) {
		const fresh = path.join( WORK, 'fresh-site' )
		freshSite( fresh )
		wp( fresh, [ 'core', 'install', '--url=http://127.0.0.1:' + ( +PORT + 1 ), '--title=Fresh', '--admin_user=admin', '--admin_password=admin123', '--admin_email=a@example.com', '--skip-email' ] )
		installZip( fresh, args.new, FOLDER )
		wp( fresh, [ 'plugin', 'activate', FOLDER ] )
		wp( fresh, [ 'eval', 'do_action( "admin_init" );' ] )
		fs.writeFileSync( path.join( WORK, 'fresh-settings.json' ), JSON.stringify( dumpSettings( fresh ), null, 1 ) )
	}
	if ( step === 'report' || step === 'all' || step === 'all-from-snapshot' ) {
		writeReport()
	}
	if ( timings.length ) {
		timings.push( { step: 'total (' + ( process.argv[ 2 ] || '' ) + ')', seconds: Math.round( ( Date.now() - t0 ) / 100 ) / 10 } )
		const file = path.join( WORK, 'timings.json' )
		const old = fs.existsSync( file ) ? JSON.parse( fs.readFileSync( file, 'utf8' ) ) : []
		fs.writeFileSync( file, JSON.stringify( old.concat( timings.map( t => ( { ...t, at: new Date().toISOString() } ) ) ), null, 1 ) )
		log( 'timings:', timings.map( t => t.step + ' ' + t.seconds + 's' ).join( ', ' ) )
	}
	if ( step === 'help' ) {
		console.log( fs.readFileSync( __filename, 'utf8' ).split( '*/' )[ 0 ] )
	}
}

function appendIssues( md, heading, issues ) {
	md.push( heading, '' )
	if ( ! issues.length ) {
		md.push( 'none', '' )
		return
	}
	const cap = 80
	issues.slice( 0, cap ).forEach( i => md.push( '- ' + i ) )
	if ( issues.length > cap ) {
		md.push( '- …and ' + ( issues.length - cap ) + ' more' )
	}
	md.push( '' )
}

function writeReport() {
	const read = f => fs.existsSync( f ) ? JSON.parse( fs.readFileSync( f, 'utf8' ) ) : null
	const md = [ '# Stackable upgrade check', '', 'Old: ' + state.oldVersion + ' (' + state.oldPlan + ') -> New: ' + state.newVersion + ' (' + state.newPlan + ')', '' ]
	for ( const d of fs.readdirSync( WORK ).filter( f => f.startsWith( 'diff-' ) ).sort() ) {
		const s = read( path.join( WORK, d, 'summary.json' ) )
		if ( ! s ) {
			continue
		}
		md.push( '## ' + d, '', JSON.stringify( s.counts ), '' )
		s.rows.filter( r => r.status !== 'PASS' ).forEach( r => md.push( '- ' + r.name + ': ' + r.status + ' ' + ( r.diffPct ?? '' ) + '% ' + ( r.size || '' ) ) )
		md.push( '' )
	}
	const f = read( path.join( WORK, 'fresh-settings.json' ) )
	const n = read( path.join( WORK, 'new/settings.json' ) )
	const o = read( path.join( WORK, 'old/settings.json' ) )
	if ( o && n ) {
		md.push( '## Settings: old -> upgraded', '', '| Option | Old | Upgraded |', '|---|---|---|', ...settingsDiff( o, n ), '' )
	}
	if ( n && f ) {
		md.push( '## Settings: upgraded vs fresh install', '', '| Option | Upgraded | Fresh |', '|---|---|---|', ...settingsDiff( n, f ), '' )
	}
	const seed = read( path.join( WORK, 'old/seed-report.json' ) )
	if ( ! seed ) {
		md.push( '## Seed errors', '', 'no seed-report.json', '' )
	} else {
		appendIssues( md, '## Seed errors', collectIssues( seed ) )
	}
	const captureIssues = []
	for ( const dir of fs.readdirSync( WORK ).sort() ) {
		const cap = read( path.join( WORK, dir, 'capture-report.json' ) )
		if ( ! cap ) {
			continue
		}
		collectIssues( cap ).forEach( i => captureIssues.push( dir + ': ' + i ) )
	}
	appendIssues( md, '## Capture errors', captureIssues )
	md.push( '## Coverage', '', ...SURFACES.map( s => '- ' + s ), '', '## Compatibility options', '', ...COMPAT_OPTIONS.map( c => '- ' + c.key + ': ' + c.label ), '' )
	fs.writeFileSync( path.join( WORK, 'REPORT.md' ), md.join( '\n' ) )
	log( 'wrote', path.join( WORK, 'REPORT.md' ) )
}

main().catch( e => {
	console.error( e.message )
	process.exit( 1 )
} )
