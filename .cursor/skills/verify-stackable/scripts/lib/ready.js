const { chromium } = require( '@playwright/test' )
const { redact } = require( './redact' )

const pageShowsLicense = async page => {
	const text = await page.locator( 'body' ).innerText().catch( () => '' )
	return /sk_[A-Za-z0-9_-]{6,}/.test( text )
}

/**
 * Open the block editor and report whether this Playground is usable.
 * Reads block registration and the isPro flag. Does not save the post.
 *
 * @param {object} run
 * @param {boolean} expectPro
 * @param {string[]} requiredBlocks Block names that must be registered.
 */
const probeEditor = async ( run, expectPro, requiredBlocks = [ 'stackable/columns' ] ) => {
	delete process.env.PLAYWRIGHT_BROWSERS_PATH

	const consoleErrors = []
	const browser = await chromium.launch()
	const context = await browser.newContext( {
		storageState: run.storageState,
		viewport: { width: 1280, height: 800 },
		ignoreHTTPSErrors: true,
	} )
	const page = await context.newPage()

	page.on( 'console', message => {
		if ( message.type() === 'error' ) {
			consoleErrors.push( redact( message.text() ) )
		}
	} )
	page.on( 'pageerror', error => {
		consoleErrors.push( redact( error.message ) )
	} )

	try {
		await page.goto( `${ run.baseURL }/wp-admin/post-new.php`, {
			waitUntil: 'domcontentloaded',
			timeout: 60_000,
		} )

		const loggedIn = ! page.url().includes( 'wp-login.php' )
		await page.waitForFunction( names => {
			const types = window.wp?.blocks?.getBlockTypes?.() || []
			return names.every( name => types.some( block => block.name === name ) )
		}, requiredBlocks, { timeout: 60_000 } )

		const editor = await page.evaluate( names => {
			const types = window.wp.blocks.getBlockTypes().map( block => block.name )
			const stackable = types.filter( name => name.startsWith( 'stackable/' ) )
			const rawPro = window.stackable?.isPro
			// wp_localize_script turns PHP true into the string "1".
			const isPro = rawPro === true || rawPro === 1 || rawPro === '1'
			return {
				isPro,
				hasColumns: stackable.includes( 'stackable/columns' ),
				missingBlocks: names.filter( name => ! stackable.includes( name ) ),
				stackableCount: stackable.length,
			}
		}, requiredBlocks )

		const licenseOnPage = await pageShowsLicense( page )

		return {
			loggedIn,
			expectPro,
			isPro: editor.isPro,
			modeMatches: editor.isPro === expectPro,
			hasColumns: editor.hasColumns,
			missingBlocks: editor.missingBlocks,
			stackableCount: editor.stackableCount,
			consoleErrors,
			licenseOnPage,
		}
	} finally {
		await browser.close()
	}
}

module.exports = {
	probeEditor,
	pageShowsLicense,
}
