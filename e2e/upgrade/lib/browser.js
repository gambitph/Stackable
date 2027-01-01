/**
 * Small browser helpers shared by the seed, capture and probe steps.
 * Uses playwright-core with an installed Chrome (CHROME_PATH), so no browser download is needed.
 */
const { chromium } = require( 'playwright-core' )

const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome'

// CSS that freezes motion so two screenshots of the same thing match pixel for pixel.
const FREEZE_CSS = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}'

async function launch( { width = 1440, height = 900 } = {} ) {
	const browser = await chromium.launch( { executablePath: CHROME, args: [ '--no-sandbox', '--font-render-hinting=none', '--disable-lcd-text', '--hide-scrollbars' ] } )
	const context = await browser.newContext( { viewport: { width, height }, deviceScaleFactor: 1 } )
	const page = await context.newPage()
	// Collect page errors and console errors so the report can list them.
	page.errorsSeen = []
	page.on( 'pageerror', e => page.errorsSeen.push( 'pageerror: ' + e.message.slice( 0, 200 ) ) )
	page.on( 'console', m => {
		if ( m.type() === 'error' ) {
			page.errorsSeen.push( 'console: ' + m.text().slice( 0, 200 ) )
		}
	} )
	return {
		browser, context, page,
	}
}

async function login( page, base, user = 'admin', pass = 'admin123' ) {
	await page.goto( base + '/wp-login.php' )
	await page.fill( '#user_login', user )
	await page.fill( '#user_pass', pass )
	await Promise.all( [ page.waitForNavigation(), page.click( '#wp-submit' ) ] )
}

// Turns off WordPress welcome guides and pattern pickers so they don't cover the editor.
async function quietEditorPrefs( page ) {
	await page.evaluate( () => {
		const p = wp.data.dispatch( 'core/preferences' )
		for ( const scope of [ 'core/edit-post', 'core/edit-site', 'core' ] ) {
			for ( const k of [ 'welcomeGuide', 'welcomeGuideStyles', 'welcomeGuidePage', 'welcomeGuideTemplate', 'enableChoosePatternModal' ] ) {
				try {
					p.set( scope, k, false )
				} catch ( e ) {}
			}
		}
		try {
			p.set( 'core/edit-post', 'fullscreenMode', true )
		} catch ( e ) {}
	} )
}

// The editor content lives in an iframe in recent WordPress versions.
function canvasFrame( page ) {
	return page.frame( { name: 'editor-canvas' } ) || page.mainFrame()
}

async function openEditor( page, url ) {
	await page.goto( url )
	await page.waitForSelector( 'iframe[name="editor-canvas"], .editor-styles-wrapper', { timeout: 90000 } )
	await page.waitForFunction( () => window.wp && wp.data && wp.data.select( 'core/block-editor' ), null, { timeout: 60000 } )
	await settle( page, {
		quiet: 300, max: 2000, min: 500,
	} )
	await quietEditorPrefs( page )
	await page.keyboard.press( 'Escape' )
	const frame = canvasFrame( page )
	await frame.addStyleTag( { content: FREEZE_CSS } ).catch( () => {} )
	await page.addStyleTag( { content: FREEZE_CSS } ).catch( () => {} )
	await waitForImages( frame )
	await settle( page, {
		quiet: 500, max: 3000, min: 500,
	} )
	return frame
}

async function waitForImages( frame, timeout = 15000 ) {
	await frame.evaluate( async t => {
		const imgs = [ ...document.images ]
		imgs.forEach( i => {
			i.loading = 'eager'
		} )
		await Promise.race( [
			Promise.all( imgs.map( i => i.complete ? null : new Promise( r => {
				i.onload = i.onerror = r
			} ) ) ),
			new Promise( r => setTimeout( r, t ) ),
		] )
		if ( document.fonts ) {
			await document.fonts.ready
		}
	}, timeout ).catch( () => {} )
}

// Walks all blocks and returns the ones the editor says are invalid ("unexpected or invalid content").
async function blockHealth( page ) {
	return page.evaluate( () => {
		const out = {
			total: 0, invalid: [], missing: [],
		}
		const walk = list => list.forEach( b => {
			out.total++
			if ( b.isValid === false ) {
				out.invalid.push( b.name + ( b.attributes.uniqueId ? '#' + b.attributes.uniqueId : '' ) )
			}
			if ( b.name === 'core/missing' ) {
				out.missing.push( b.attributes.originalName )
			}
			walk( b.innerBlocks )
		} )
		walk( wp.data.select( 'core/block-editor' ).getBlocks() )
		return out
	} )
}

// Waits until the page stops changing instead of sleeping a fixed time.
// It resolves once nothing in the DOM changed for "quiet" ms, no finite CSS animation is
// running and no visible image is still loading (or after "max" ms). "min" ms is always
// waited first, so a reaction to the last click can start. Fixed sleeps made most of the
// old runtime; this usually returns much sooner and still waits longer when the page is slow.
async function settle( page, {
	quiet = 400, max = 4000, min = 150,
} = {} ) {
	await page.waitForTimeout( min )
	const watch = target => target.evaluate( ( { quiet, max } ) => new Promise( resolve => {
		const start = Date.now()
		let lastChange = start
		const obs = new MutationObserver( () => {
			lastChange = Date.now()
		} )
		obs.observe( document.documentElement, {
			subtree: true, childList: true, attributes: true, characterData: true,
		} )
		const tick = () => {
			const now = Date.now()
			const animating = document.getAnimations().some( a => a.playState === 'running' && a.effect && a.effect.getTiming().iterations !== Infinity )
			const loading = [ ...document.images ].some( i => ! i.complete && i.getBoundingClientRect().width > 0 )
			if ( now - start >= max || ( now - lastChange >= quiet && ! animating && ! loading ) ) {
				obs.disconnect()
				resolve()
				return
			}
			setTimeout( tick, 100 )
		}
		tick()
	} ), { quiet, max } ).catch( () => {} )
	const jobs = [ watch( page ) ]
	const frame = page.frame( { name: 'editor-canvas' } )
	if ( frame ) {
		jobs.push( watch( frame ) )
	}
	await Promise.all( jobs )
}

module.exports = {
	launch, login, openEditor, canvasFrame, waitForImages, blockHealth, quietEditorPrefs, settle, FREEZE_CSS,
}
