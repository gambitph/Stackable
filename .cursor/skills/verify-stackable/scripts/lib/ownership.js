const { execFileSync } = require( 'child_process' )
const { listenerPids, pidAlive } = require( './playground' )

const parentPid = pid => {
	try {
		const output = execFileSync( 'ps', [ '-o', 'ppid=', '-p', String( pid ) ], { encoding: 'utf8' } )
		return output.trim()
	} catch ( error ) {
		return ''
	}
}

const isDescendantOf = ( pid, ancestor ) => {
	let current = String( pid )
	const root = String( ancestor )
	for ( let hop = 0; hop < 12; hop++ ) {
		if ( ! current || current === '0' || current === '1' ) {
			return false
		}
		if ( current === root ) {
			return true
		}
		current = parentPid( current )
	}
	return false
}

/**
 * The port must be listened on by the process this run started, or its child.
 */
const portOwnedByRun = run => {
	const listeners = listenerPids( run.port )
	if ( ! listeners.length ) {
		return { ok: false, reason: `Nothing is listening on port ${ run.port }.`, listeners }
	}
	if ( ! pidAlive( run.pid ) && ! listeners.some( pid => isDescendantOf( pid, run.pid ) ) ) {
		return {
			ok: false,
			reason: `Recorded server pid ${ run.pid } is not running.`,
			listeners,
		}
	}
	const owned = listeners.filter( pid => String( pid ) === String( run.pid ) || isDescendantOf( pid, run.pid ) )
	if ( ! owned.length ) {
		return {
			ok: false,
			reason: `Port ${ run.port } is owned by a process this run did not start.`,
			listeners,
		}
	}
	return { ok: true, listeners: owned }
}

module.exports = {
	portOwnedByRun,
}
