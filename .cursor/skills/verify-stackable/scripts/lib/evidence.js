const fs = require( 'fs' )
const path = require( 'path' )
const { redact } = require( './redact' )

const featureDir = feature => {
	const root = process.env.VERIFY_EVIDENCE_DIR
	if ( ! root ) {
		throw new Error( 'VERIFY_EVIDENCE_DIR is not set. Launch, then drive.' )
	}
	const dir = path.join( root, feature )
	fs.mkdirSync( dir, { recursive: true } )
	return dir
}

const writeJson = ( file, value ) => {
	fs.writeFileSync( file, JSON.stringify( value, null, 2 ) )
}

const writeSummary = ( dir, summary ) => {
	const safe = JSON.parse( redact( JSON.stringify( summary ) ) )
	writeJson( path.join( dir, 'summary.json' ), safe )
	return safe
}

module.exports = {
	featureDir,
	writeJson,
	writeSummary,
}
