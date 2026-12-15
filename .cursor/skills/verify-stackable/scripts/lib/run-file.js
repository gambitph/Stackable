const fs = require( 'fs' )
const path = require( 'path' )
const { evidenceRoot } = require( './repo' )

const currentPath = mode => path.join( evidenceRoot(), `current-${ mode }.json` )

const readRun = file => {
	const raw = fs.readFileSync( file, 'utf8' )
	return JSON.parse( raw )
}

const readCurrent = mode => {
	const file = process.env.VERIFY_RUN || currentPath( mode )
	if ( ! fs.existsSync( file ) ) {
		throw new Error( `No verification run file at ${ file }. Launch first.` )
	}
	const run = readRun( file )
	if ( run.mode !== mode ) {
		throw new Error( `Run file mode is ${ run.mode }, expected ${ mode }.` )
	}
	return run
}

const writeRun = run => {
	fs.mkdirSync( run.evidenceDir, { recursive: true } )
	const file = path.join( run.evidenceDir, 'run.json' )
	fs.writeFileSync( file, JSON.stringify( run, null, 2 ) )
	fs.writeFileSync( currentPath( run.mode ), JSON.stringify( run, null, 2 ) )
	return file
}

module.exports = {
	currentPath,
	readCurrent,
	readRun,
	writeRun,
}
