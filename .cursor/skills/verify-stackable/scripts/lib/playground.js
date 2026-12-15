const { spawn, execFileSync } = require( 'child_process' )
const fs = require( 'fs' )
const http = require( 'http' )
const net = require( 'net' )
const path = require( 'path' )
const { redact } = require( './redact' )
const { repoRoot } = require( './repo' )

const portFree = port => new Promise( resolve => {
	const server = net.createServer()
	server.once( 'error', () => resolve( false ) )
	server.once( 'listening', () => server.close( () => resolve( true ) ) )
	server.listen( port, '127.0.0.1' )
} )

const allocatePort = async start => {
	if ( process.env.WP_PORT ) {
		const port = Number( process.env.WP_PORT )
		if ( ! Number.isInteger( port ) || port < 1 ) {
			throw new Error( 'WP_PORT must be an integer port this run can bind.' )
		}
		if ( ! await portFree( port ) ) {
			throw new Error( `WP_PORT ${ port } is already in use. Refusing to attach to an existing server.` )
		}
		return port
	}

	for ( let port = start; port < start + 40; port++ ) {
		if ( await portFree( port ) ) {
			return port
		}
	}
	throw new Error( `No free port from ${ start } through ${ start + 39 }.` )
}

const probe = port => new Promise( ( resolve, reject ) => {
	const req = http.get( {
		hostname: '127.0.0.1',
		port,
		path: '/',
		timeout: 4000,
	}, res => {
		res.resume()
		resolve( res.statusCode || 0 )
	} )
	req.on( 'error', reject )
	req.on( 'timeout', () => {
		req.destroy()
		reject( new Error( 'timeout' ) )
	} )
} )

const waitForHttp = async ( port, timeoutMs ) => {
	const start = Date.now()
	let lastError = 'no response'
	while ( Date.now() - start < timeoutMs ) {
		try {
			const status = await probe( port )
			if ( status ) {
				return status
			}
		} catch ( error ) {
			lastError = error.message
		}
		await new Promise( resolve => setTimeout( resolve, 1500 ) )
	}
	throw new Error( `Playground on port ${ port } did not respond (${ lastError }).` )
}

const listenerPids = port => {
	try {
		const output = execFileSync( 'lsof', [
			'-nP',
			`-iTCP:${ port }`,
			'-sTCP:LISTEN',
			'-t',
		], { encoding: 'utf8' } )
		return output.split( '\n' ).map( line => line.trim() ).filter( Boolean )
	} catch ( error ) {
		if ( error.status === 1 ) {
			return []
		}
		throw error
	}
}

/**
 * Start the same @wp-playground/cli server command as playwright.config.js.
 * Node is invoked on the CLI entry so the recorded pid is the server process.
 *
 * @param {object} options
 * @param {number} options.port
 * @param {string[]} options.mounts host:vfs pairs
 * @param {string} options.blueprint
 * @param {string} options.php
 * @param {string} options.wp
 * @param {string} options.logFile
 */
const startServer = ( {
	port, mounts, blueprint, php, wp, logFile,
} ) => {
	const cli = path.join( repoRoot, 'node_modules/@wp-playground/cli/wp-playground.js' )
	const args = [
		cli,
		'server',
		...mounts.map( mount => `--mount=${ mount }` ),
		`--blueprint=${ blueprint }`,
		`--php=${ php }`,
		`--wp=${ wp }`,
		`--port=${ String( port ) }`,
		'--workers=1',
	]

	fs.mkdirSync( path.dirname( logFile ), { recursive: true } )
	const log = fs.createWriteStream( logFile, { flags: 'a' } )
	const write = chunk => {
		log.write( redact( chunk.toString() ) )
	}

	const child = spawn( process.execPath, args, {
		cwd: repoRoot,
		detached: true,
		stdio: [ 'ignore', 'pipe', 'pipe' ],
		env: {
			...process.env,
			WP_PORT: String( port ),
		},
	} )

	child.stdout.on( 'data', write )
	child.stderr.on( 'data', write )
	child.stdout.unref()
	child.stderr.unref()
	if ( typeof log.unref === 'function' ) {
		log.unref()
	}
	child.on( 'error', error => {
		write( `server process error: ${ error.message }\n` )
	} )
	child.unref()

	return child.pid
}

const pidAlive = pid => {
	try {
		process.kill( Number( pid ), 0 )
		return true
	} catch ( error ) {
		return error.code === 'EPERM'
	}
}

const signalPid = ( pid, signal ) => {
	try {
		process.kill( -Number( pid ), signal )
		return true
	} catch ( error ) {
		if ( error.code === 'ESRCH' ) {
			try {
				process.kill( Number( pid ), signal )
				return true
			} catch ( inner ) {
				if ( inner.code === 'ESRCH' ) {
					return false
				}
				throw inner
			}
		}
		throw error
	}
}

module.exports = {
	portFree,
	allocatePort,
	waitForHttp,
	listenerPids,
	startServer,
	pidAlive,
	signalPid,
}
