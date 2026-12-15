const fs = require( 'fs' )
const path = require( 'path' )
const { repoRoot } = require( './repo' )

const SKIP_DIRS = new Set( [ 'node_modules', '.git', 'dist', 'build', 'vendor' ] )

const newestFile = ( dir, accept ) => {
	let max = 0
	let file = ''

	const walk = current => {
		let entries
		try {
			entries = fs.readdirSync( current, { withFileTypes: true } )
		} catch ( error ) {
			if ( error.code === 'ENOENT' ) {
				return
			}
			throw error
		}

		for ( const entry of entries ) {
			if ( SKIP_DIRS.has( entry.name ) ) {
				continue
			}
			const full = path.join( current, entry.name )
			if ( entry.isDirectory() ) {
				walk( full )
				continue
			}
			if ( accept && ! accept( full ) ) {
				continue
			}
			const mtime = fs.statSync( full ).mtimeMs
			if ( mtime > max ) {
				max = mtime
				file = full
			}
		}
	}

	walk( dir )
	return { mtimeMs: max, file }
}

const buildOutputs = () => {
	const dirs = [
		path.join( repoRoot, 'dist' ),
		path.join( repoRoot, 'pro__premium_only', 'dist' ),
	]
	let best = { mtimeMs: 0, file: '' }
	for ( const dir of dirs ) {
		const found = newestFile( dir, file => /\.(js|css)$/.test( file ) )
		if ( found.mtimeMs > best.mtimeMs ) {
			best = found
		}
	}
	return best
}

const sourceTrees = () => {
	const trees = [ path.join( repoRoot, 'src' ) ]
	const premiumSrc = path.join( repoRoot, 'pro__premium_only', 'src' )
	if ( fs.existsSync( premiumSrc ) ) {
		trees.push( premiumSrc )
	}
	return trees
}

/**
 * The built js/css must be newer than the newest edit under src/ and,
 * when that checkout exists, pro__premium_only/src/.
 */
const checkBuildFreshness = () => {
	const output = buildOutputs()
	if ( ! output.file ) {
		return {
			ok: false,
			reason: 'No built js or css under dist/. Run the edition build before launch.',
		}
	}

	const stale = []
	for ( const tree of sourceTrees() ) {
		const source = newestFile( tree )
		if ( source.mtimeMs > output.mtimeMs ) {
			stale.push( {
				source: path.relative( repoRoot, source.file ),
				output: path.relative( repoRoot, output.file ),
			} )
		}
	}

	if ( stale.length ) {
		return {
			ok: false,
			reason: 'Source edits are newer than the build.',
			stale,
			output: path.relative( repoRoot, output.file ),
		}
	}

	return {
		ok: true,
		output: path.relative( repoRoot, output.file ),
	}
}

const readBuildType = () => {
	const plugin = fs.readFileSync( path.join( repoRoot, 'plugin.php' ), 'utf8' )
	const match = plugin.match( /define\(\s*'STACKABLE_BUILD',\s*'([a-z]+)'\s*\)/ )
	return match ? match[ 1 ] : ''
}

module.exports = {
	checkBuildFreshness,
	readBuildType,
}
