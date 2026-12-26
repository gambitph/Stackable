/**
 * CI helper for pngquant-bin.
 *
 * Callers observe a working `vendor/pngquant` binary, or a non-zero failure
 * that does not pretend the problem is a missing libpng-dev package.
 */

const assert = require( 'assert/strict' )
const {
	chmodSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} = require( 'fs' )
const { spawnSync } = require( 'child_process' )
const { tmpdir } = require( 'os' )
const { join } = require( 'path' )
const { createHash } = require( 'crypto' )
const test = require( 'node:test' )
const {
	ensurePngquantBin,
	LINUX_X64_SHA256,
} = require( './ensure-pngquant-bin' )

const sha256 = contents => createHash( 'sha256' ).update( contents ).digest( 'hex' )

const withDirs = fn => {
	const root = mkdtempSync( join( tmpdir(), 'stk-pngquant-' ) )
	const dest = join( root, 'node_modules', 'pngquant-bin', 'vendor', 'pngquant' )
	const source = join( root, 'pngquant-linux-x64' )
	try {
		return fn( { root, dest, source } )
	} finally {
		rmSync( root, { recursive: true, force: true } )
	}
}

const writeExecutable = ( filePath, contents ) => {
	mkdirSync( join( filePath, '..' ), { recursive: true } )
	writeFileSync( filePath, contents )
	chmodSync( filePath, 0o755 )
}

test( 'leaves a working binary in place', () => {
	withDirs( ( { dest, source } ) => {
		writeExecutable( dest, 'already-there' )
		const result = ensurePngquantBin( {
			dest,
			source,
			platform: 'linux',
			arch: 'x64',
			expectedHash: 'unused',
			run: () => ( { status: 0 } ),
		} )
		assert.equal( result.status, 'already-present' )
		assert.equal( readFileSync( dest, 'utf8' ), 'already-there' )
	} )
} )

test( 'installs the vendored linux binary when pngquant-bin has none', () => {
	withDirs( ( { dest, source } ) => {
		const payload = 'vendored-pngquant'
		writeExecutable( source, payload )
		const result = ensurePngquantBin( {
			dest,
			source,
			platform: 'linux',
			arch: 'x64',
			expectedHash: sha256( payload ),
			run: () => ( { status: 0 } ),
		} )
		assert.equal( result.status, 'installed' )
		assert.equal( readFileSync( dest, 'utf8' ), payload )
	} )
} )

test( 'replaces a dest file that does not run', () => {
	withDirs( ( { dest, source } ) => {
		writeExecutable( dest, 'broken' )
		writeExecutable( source, 'fixed' )
		ensurePngquantBin( {
			dest,
			source,
			platform: 'linux',
			arch: 'x64',
			expectedHash: sha256( 'fixed' ),
			run: bin => ( { status: bin === dest && readFileSync( dest, 'utf8' ) === 'fixed' ? 0 : 1 } ),
		} )
		assert.equal( readFileSync( dest, 'utf8' ), 'fixed' )
	} )
} )

test( 'fails closed on a checksum mismatch and does not write dest', () => {
	withDirs( ( { dest, source } ) => {
		writeExecutable( source, 'tampered' )
		assert.throws(
			() => ensurePngquantBin( {
				dest,
				source,
				platform: 'linux',
				arch: 'x64',
				expectedHash: '0'.repeat( 64 ),
				run: () => ( { status: 1 } ),
			} ),
			error => {
				assert.match( error.message, /checksum mismatch/ )
				assert.doesNotMatch( error.message, /libpng-dev/ )
				return true
			}
		)
		assert.equal( existsSync( dest ), false )
	} )
} )

test( 'fails closed when the download source is missing', () => {
	withDirs( ( { dest, source } ) => {
		assert.throws(
			() => ensurePngquantBin( {
				dest,
				source,
				platform: 'linux',
				arch: 'x64',
				expectedHash: LINUX_X64_SHA256,
				run: () => ( { status: 1 } ),
			} ),
			error => {
				assert.match( error.message, /missing/ )
				assert.doesNotMatch( error.message, /libpng-dev/ )
				return true
			}
		)
		assert.equal( existsSync( dest ), false )
	} )
} )

test( 'does not silently skip a failed binary on linux', () => {
	withDirs( ( { dest, source } ) => {
		writeExecutable( source, 'bad-bin' )
		assert.throws(
			() => ensurePngquantBin( {
				dest,
				source,
				platform: 'linux',
				arch: 'x64',
				expectedHash: sha256( 'bad-bin' ),
				run: () => ( { status: 1 } ),
			} ),
			error => {
				assert.match( error.message, /--version failed/ )
				assert.doesNotMatch( error.message, /libpng-dev/ )
				return true
			}
		)
	} )
} )

const isLinuxX64 = process.platform === 'linux' && process.arch === 'x64'
const vendoredLinuxBinary = join( __dirname, 'ci', 'pngquant-linux-x64' )

test( 'the vendored linux binary is pngquant 2.10.1', { skip: ! isLinuxX64 }, () => {
	withDirs( ( { dest, source } ) => {
		copyFileSync( vendoredLinuxBinary, source )
		chmodSync( source, 0o755 )
		const result = ensurePngquantBin( {
			dest,
			source,
			platform: 'linux',
			arch: 'x64',
			expectedHash: LINUX_X64_SHA256,
		} )
		assert.equal( result.status, 'installed' )
		const version = spawnSync( dest, [ '--version' ], { encoding: 'utf8' } )
		assert.equal( version.status, 0 )
		assert.match( version.stdout, /2\.10\.1/ )
	} )
} )

test( 'a tampered vendored file is rejected before dest is written', { skip: ! isLinuxX64 }, () => {
	withDirs( ( { dest, source } ) => {
		copyFileSync( vendoredLinuxBinary, source )
		writeFileSync( source, Buffer.concat( [ readFileSync( source ), Buffer.from( 'x' ) ] ) )
		assert.throws(
			() => ensurePngquantBin( {
				dest,
				source,
				platform: 'linux',
				arch: 'x64',
				expectedHash: LINUX_X64_SHA256,
			} ),
			error => {
				assert.match( error.message, /checksum mismatch/ )
				assert.doesNotMatch( error.message, /libpng-dev/ )
				return true
			}
		)
		assert.equal( existsSync( dest ), false )
	} )
} )
