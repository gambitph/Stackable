const fs = require( 'fs' )
const path = require( 'path' )
const { readCurrent } = require( './run-file' )
const { signalPid, pidAlive, listenerPids } = require( './playground' )
const { portOwnedByRun } = require( './ownership' )

const sleep = ms => new Promise( resolve => setTimeout( resolve, ms ) )

const cleanupRun = async mode => {
	const run = readCurrent( mode )
	const listeners = listenerPids( run.port )

	if ( listeners.length ) {
		const owned = portOwnedByRun( run )
		if ( ! owned.ok ) {
			throw new Error( owned.reason )
		}
		signalPid( run.pid, 'SIGTERM' )
		for ( let attempt = 0; attempt < 20; attempt++ ) {
			if ( ! pidAlive( run.pid ) && listenerPids( run.port ).length === 0 ) {
				break
			}
			await sleep( 500 )
		}
		if ( pidAlive( run.pid ) || listenerPids( run.port ).length ) {
			signalPid( run.pid, 'SIGKILL' )
			await sleep( 500 )
		}
	}

	const stillListening = listenerPids( run.port )
	const evidenceKept = fs.existsSync( path.join( run.evidenceDir, 'ready.json' ) )
	const record = {
		stoppedPid: run.pid,
		port: run.port,
		portClosed: stillListening.length === 0,
		evidenceDir: run.evidenceDir,
		evidenceKept,
	}
	fs.writeFileSync( path.join( run.evidenceDir, 'cleanup.json' ), JSON.stringify( record, null, 2 ) )

	if ( stillListening.length || ! evidenceKept ) {
		throw new Error( `portClosed=${ record.portClosed } evidenceKept=${ evidenceKept }` )
	}

	return record
}

module.exports = { cleanupRun }
