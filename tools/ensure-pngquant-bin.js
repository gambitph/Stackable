/**
 * Place the pngquant-bin vendor binary without running its postinstall.
 *
 * pngquant-bin@6.0.1 downloads linux/x64/pngquant from GitHub raw during
 * `npm ci`. Many parallel CI jobs hit Fastly's connection cap (HTTP 503),
 * then the package tries to compile from source and reports a misleading
 * "libpng-dev is installed" error. CI skips that postinstall and copies
 * the same upstream linux x64 binary from tools/ci/.
 */

const { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync } = require( 'fs' )
const { spawnSync } = require( 'child_process' )
const { createHash } = require( 'crypto' )
const path = require( 'path' )

// imagemin/pngquant-bin v6.0.1 vendor/linux/x64/pngquant
const LINUX_X64_SHA256 = '54f76704156c2f95a1091996a68d206574b4b0b99635fab4562fa7990f1dbf4c'

const defaultDest = path.join( __dirname, '..', 'node_modules', 'pngquant-bin', 'vendor', 'pngquant' )
const defaultSource = path.join( __dirname, 'ci', 'pngquant-linux-x64' )

const sha256File = filePath => {
	return createHash( 'sha256' ).update( readFileSync( filePath ) ).digest( 'hex' )
}

const defaultRun = bin => spawnSync( bin, [ '--version' ], { encoding: 'utf8' } )

const isWorkingBinary = ( dest, run ) => {
	if ( ! existsSync( dest ) ) {
		return false
	}
	return run( dest ).status === 0
}

const ensurePngquantBin = ( options = {} ) => {
	const dest = options.dest || defaultDest
	const source = options.source || defaultSource
	const expectedHash = options.expectedHash || LINUX_X64_SHA256
	const platform = options.platform || process.platform
	const arch = options.arch || process.arch
	const run = options.run || defaultRun

	if ( isWorkingBinary( dest, run ) ) {
		return { status: 'already-present', dest }
	}

	if ( platform !== 'linux' || arch !== 'x64' ) {
		throw new Error(
			`pngquant-bin has no working binary at ${ dest }. ` +
			`On ${ platform }/${ arch }, run npm install without --ignore-scripts.`
		)
	}

	if ( ! existsSync( source ) ) {
		throw new Error( `Vendored pngquant binary is missing: ${ source }` )
	}

	const actualHash = sha256File( source )
	if ( actualHash !== expectedHash ) {
		throw new Error(
			`Vendored pngquant checksum mismatch (got ${ actualHash }, expected ${ expectedHash }).`
		)
	}

	mkdirSync( path.dirname( dest ), { recursive: true } )
	const tmp = `${ dest }.tmp`
	copyFileSync( source, tmp )
	chmodSync( tmp, 0o755 )
	renameSync( tmp, dest )

	if ( ! isWorkingBinary( dest, run ) ) {
		throw new Error( `pngquant was installed at ${ dest } but --version failed.` )
	}

	return { status: 'installed', dest }
}

module.exports = {
	ensurePngquantBin,
	LINUX_X64_SHA256,
}

if ( require.main === module ) {
	try {
		const result = ensurePngquantBin()
		console.log( `pngquant-bin ${ result.status }: ${ result.dest }` ) // eslint-disable-line
	} catch ( err ) {
		console.error( err.message ) // eslint-disable-line
		process.exit( 1 )
	}
}
