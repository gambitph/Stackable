const path = require( 'path' )

// scripts/lib -> scripts -> verify-stackable -> skills -> .cursor -> repo root
const repoRoot = path.resolve( __dirname, '../../../../../' )

const evidenceRoot = () => path.join( repoRoot, 'verification-evidence' )

module.exports = {
	repoRoot,
	evidenceRoot,
}
