/* eslint-disable no-console -- command line tool: progress output is intended */
/**
 * Step 2 (run once with the old plugin, once with the new one): screenshot everything.
 * Usage: node capture.js <base-url> <out-dir> <pages.json> [parts]
 *   parts: comma list of pages,responsive,surfaces,admin,site (default: all)
 * Writes PNGs under <out-dir>/ and <out-dir>/capture-report.json (block health, errors, what was found).
 * File names are stable so compare.js can pair old and new shots.
 */
const fs = require( 'fs' )
const path = require( 'path' )
const {
	launch, login, openEditor, canvasFrame, waitForImages, blockHealth, settle, FREEZE_CSS,
} = require( './lib/browser' )

const [ , , BASE, OUT, PAGES_JSON, PARTS = 'pages,responsive,surfaces,admin,site' ] = process.argv
const parts = PARTS.split( ',' )
const ids = JSON.parse( fs.readFileSync( PAGES_JSON, 'utf8' ) )
const report = {
	pages: {}, surfaces: {}, admin: {}, site: {}, notFound: [],
}
// --editor-only (set by run.js): skip every frontend screenshot.
const EDITOR_ONLY = process.env.UPGRADE_CHECK_EDITOR_ONLY === '1'
// Seconds spent in each part, written to capture-report.json.
const partSeconds = {}
fs.mkdirSync( OUT, { recursive: true } )
const shot = name => path.join( OUT, name + '.png' )

// Things that change by themselves (timers, maps, video) are painted over in screenshots.
const MASK = '.stk-block-countdown, .stk-block-map, iframe:not([name="editor-canvas"]), video'
// Ensure the canvas iframe is tall enough for the whole page, then screenshot it.
// The post editor canvas: an iframe in some WordPress versions, the editor wrapper itself in others.
const canvasLocator = page => page.locator( 'iframe[name="editor-canvas"]' ).or( page.locator( '.editor-styles-wrapper' ).first() ).first()

async function shootCanvas( page, name, maxH = 16000 ) {
	const frame = canvasFrame( page )
	await waitForImages( frame )
	const h = await frame.evaluate( () => document.documentElement.scrollHeight ).catch( () => 900 )
	const vp = page.viewportSize()
	await page.setViewportSize( { width: vp.width, height: Math.min( h + 140, maxH ) } )
	await settle( page, { max: 1500 } )
	const el = await page.$( 'iframe[name="editor-canvas"]' ) || await page.$( '.editor-styles-wrapper' )
	await el.screenshot( { path: shot( name ), mask: [ frame.locator( MASK ) ] } )
	await page.setViewportSize( vp )
	return { height: h, truncated: h + 140 > maxH }
}

async function closeSidebars( page ) {
	await page.evaluate( () => {
		const i = wp.data.dispatch( 'core/interface' )
		;[ 'core', 'core/edit-post', 'core/edit-site' ].forEach( s => {
			try {
				i.disableComplementaryArea( s )
			} catch ( e ) {}
		} )
	} )
	await settle( page, { max: 1500 } )
}

async function sidebarShot( page, name ) {
	const sb = page.locator( '.interface-complementary-area' ).first()
	if ( ! await sb.count() ) {
		report.notFound.push( name )
		return false
	}
	await sb.screenshot( { path: shot( name ) } )
	return true
}

// Expands every collapsed panel in the open sidebar so all controls are in the screenshot.
async function expandAllPanels( page ) {
	for ( let pass = 0; pass < 3; pass++ ) {
		const n = await page.evaluate( () => {
			const closed = [ ...document.querySelectorAll( '.interface-complementary-area .components-panel__body:not(.is-opened) > .components-panel__body-title button' ) ]
			closed.forEach( b => b.click() )
			return closed.length
		} )
		await settle( page, { max: 1500 } )
		if ( ! n ) {
			break
		}
	}
}

async function editorErrors( page, key, store ) {
	store[ key ] = page.errorsSeen.splice( 0 ).filter( e => ! /favicon|Failed to load resource: the server responded with a status of 404/.test( e ) ).slice( 0, 10 )
}

async function capturePages( page ) {
	for ( const [ slug, id ] of Object.entries( ids ) ) {
		const r = report.pages[ slug ] = {}
		await openEditor( page, BASE + '/wp-admin/post.php?post=' + id + '&action=edit' )
		await closeSidebars( page )
		r.health = await blockHealth( page )
		r.editor = await shootCanvas( page, 'page-' + slug + '-editor' )
		await editorErrors( page, 'editorErrors', r )
		// Frontend, desktop width.
		if ( EDITOR_ONLY ) {
			continue
		}
		await page.goto( BASE + '/?page_id=' + id )
		await page.addStyleTag( { content: FREEZE_CSS + '#wpadminbar{display:none!important}html{margin-top:0!important}' } )
		await waitForImages( page.mainFrame() )
		await settle( page, { max: 1500 } )
		await page.screenshot( {
			path: shot( 'page-' + slug + '-frontend' ), fullPage: true, mask: [ page.locator( MASK ) ],
		} )
		await editorErrors( page, 'frontendErrors', r )
	}
}

// Responsive settings: tablet and mobile previews in the editor, and narrow frontend widths.
async function captureResponsive( page ) {
	for ( const slug of [ 'all-blocks-styled', 'real-site', 'design-system' ] ) {
		if ( ! ids[ slug ] ) {
			continue
		}
		for ( const device of [ 'Tablet', 'Mobile' ] ) {
			await openEditor( page, BASE + '/wp-admin/post.php?post=' + ids[ slug ] + '&action=edit' )
			await closeSidebars( page )
			await page.evaluate( d => {
				const e = wp.data.dispatch( 'core/editor' )
				if ( e.setDeviceType ) {
					e.setDeviceType( d )
				} else {
					wp.data.dispatch( 'core/edit-post' ).__experimentalSetPreviewDeviceType( d )
				}
			}, device )
			await settle( page, { max: 3000 } )
			report.pages[ slug + '-' + device ] = { editor: await shootCanvas( page, 'resp-' + slug + '-editor-' + device.toLowerCase() ) }
		}
		for ( const w of EDITOR_ONLY ? [] : [ 768, 375 ] ) {
			await page.setViewportSize( { width: w, height: 900 } )
			await page.goto( BASE + '/?page_id=' + ids[ slug ] )
			await page.addStyleTag( { content: FREEZE_CSS + '#wpadminbar{display:none!important}html{margin-top:0!important}' } )
			await waitForImages( page.mainFrame() )
			await settle( page, { max: 1500 } )
			await page.screenshot( {
				path: shot( 'resp-' + slug + '-frontend-' + w ), fullPage: true, mask: [ page.locator( MASK ) ],
			} )
		}
		await page.setViewportSize( { width: 1440, height: 900 } )
	}
	// Hover: a styled button on the frontend, before and while hovering.
	if ( ids[ 'all-blocks-styled' ] && ! EDITOR_ONLY ) {
		await page.goto( BASE + '/?page_id=' + ids[ 'all-blocks-styled' ] )
		await page.addStyleTag( { content: FREEZE_CSS } )
		const btn = page.locator( '.stk-block-button' ).first()
		if ( await btn.count() ) {
			await btn.scrollIntoViewIfNeeded()
			await btn.hover()
			await settle( page, { max: 1500 } )
			await btn.screenshot( { path: shot( 'hover-button-frontend' ) } )
			const col = page.locator( '.stk-block-columns.stk-block-background' ).first()
			if ( await col.count() ) {
				await col.hover( { position: { x: 5, y: 5 } } )
				await settle( page, { max: 1500 } )
				await col.screenshot( { path: shot( 'hover-columns-background-frontend' ) } )
			}
		}
	}
}

async function selectFirst( page, name ) {
	return page.evaluate( n => {
		const find = list => {
			for ( const b of list ) {
				if ( b.name === n ) {
					return b
				}
				const f = find( b.innerBlocks )
				if ( f ) {
					return f
				}
			}
		}
		const b = find( wp.data.select( 'core/block-editor' ).getBlocks() )
		if ( b ) {
			wp.data.dispatch( 'core/block-editor' ).selectBlock( b.clientId )
		}
		return !! b
	}, name )
}

async function captureSurfaces( page ) {
	const id = ids[ 'all-blocks-styled' ]
	const editUrl = BASE + '/wp-admin/post.php?post=' + id + '&action=edit'
	const S = report.surfaces

	// 1. Design System sidebar, and whether opening it changes the canvas (known bug being fixed elsewhere).
	await openEditor( page, editUrl )
	await closeSidebars( page )
	await page.setViewportSize( { width: 1440, height: 2400 } )
	await settle( page, { max: 1500 } )
	await canvasLocator( page ).screenshot( { path: shot( 'ds-canvas-before-open' ) } )
	const dsBtn = page.locator( 'button[aria-label="Stackable Design System"]' ).first()
	if ( await dsBtn.count() ) {
		await dsBtn.click()
		await settle( page, { max: 4000 } )
		await canvasLocator( page ).screenshot( { path: shot( 'ds-canvas-after-open' ) } )
		await sidebarShot( page, 'ds-sidebar' )
		const panels = await page.$$eval( '.interface-complementary-area .components-panel__body-toggle', b => b.map( x => x.textContent.trim() ) )
		S.designSystemPanels = panels
		for ( let i = 0; i < panels.length; i++ ) {
			// Open one panel at a time (closing the others) and screenshot the sidebar.
			await page.evaluate( idx => {
				document.querySelectorAll( '.interface-complementary-area .components-panel__body' ).forEach( ( body, j ) => {
					const open = body.classList.contains( 'is-opened' )
					if ( ( j === idx ) !== open ) {
						body.querySelector( '.components-panel__body-toggle' )?.click()
					}
				} )
			}, i )
			await settle( page, { max: 1500 } )
			await sidebarShot( page, 'ds-panel-' + String( i ).padStart( 2, '0' ) + '-' + panels[ i ].toLowerCase().replace( /[^a-z0-9]+/g, '-' ) )
		}
	} else {
		report.notFound.push( 'design-system-button' )
	}
	await editorErrors( page, 'designSystemErrors', S )

	// 2. Block inspector: every Stackable tab of a few common blocks, with all panels open.
	S.inspector = {}
	for ( const name of [ 'stackable/heading', 'stackable/columns', 'stackable/button', 'stackable/card', 'stackable/icon-list', 'stackable/image' ] ) {
		await openEditor( page, editUrl )
		await page.setViewportSize( { width: 1440, height: 4000 } )
		if ( ! await selectFirst( page, name ) ) {
			report.notFound.push( 'block ' + name )
			continue
		}
		await page.evaluate( () => wp.data.dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' ) )
		await settle( page, { max: 2000 } )
		const short = name.split( '/' )[ 1 ]
		// Stackable's inspector tabs (Layout / Style / Advanced ...).
		const tabs = await page.$$eval( '.interface-complementary-area [class*="panel-tabs"] button', b => b.map( x => ( x.getAttribute( 'aria-label' ) || x.textContent ).trim() ).filter( l => / Tab$/.test( l ) ) )
		S.inspector[ short ] = tabs
		if ( ! tabs.length ) {
			await expandAllPanels( page )
			await sidebarShot( page, 'inspector-' + short )
		}
		for ( let t = 0; t < tabs.length; t++ ) {
			await page.locator( '.interface-complementary-area button[aria-label="' + tabs[ t ] + '"]' ).first().click()
			await settle( page, { max: 1500 } )
			await expandAllPanels( page )
			await sidebarShot( page, 'inspector-' + short + '-tab' + t + '-' + tabs[ t ].toLowerCase().replace( /[^a-z0-9]+/g, '-' ) )
		}
		if ( name === 'stackable/heading' ) {
			// Block toolbar and its "Options" menu (Stackable adds save/reset style items there).
			const tb = page.locator( '.block-editor-block-contextual-toolbar, .block-editor-block-toolbar' ).first()
			if ( await tb.count() ) {
				await tb.screenshot( { path: shot( 'toolbar-heading' ) } )
				const opt = tb.locator( 'button[aria-label="Options"]' ).first()
				if ( await opt.count() ) {
					await opt.click()
					await settle( page, { max: 1500 } )
					const menu = page.locator( '.components-dropdown-menu__menu, .components-popover__content' ).last()
					if ( await menu.count() ) {
						await menu.screenshot( { path: shot( 'toolbar-heading-options-menu' ) } )
					}
					await page.keyboard.press( 'Escape' )
				}
			}
		}
		await editorErrors( page, 'inspectorErrors-' + short, S )
	}

	// 3. Icon picker popover.
	await openEditor( page, editUrl )
	if ( await selectFirst( page, 'stackable/icon' ) ) {
		await page.evaluate( () => wp.data.dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' ) )
		await settle( page, { max: 1500 } )
		const iconBtn = page.locator( '.interface-complementary-area [class*="icon-control"] button, .interface-complementary-area .ugb-icon-control__button' ).first()
		if ( await iconBtn.count() ) {
			await iconBtn.click()
			await settle( page, { max: 2000 } )
			// Wait for the icon list to finish loading (spinners gone).
			await page.waitForFunction( () => ! document.querySelector( '.components-popover .components-spinner, .components-popover [class*="spinner"]' ), null, { timeout: 20000 } ).catch( () => {} )
			await settle( page, { max: 1500 } )
			const pop = page.locator( '.components-popover' ).last()
			if ( await pop.count() ) {
				await pop.screenshot( { path: shot( 'icon-picker' ) } )
			}
			await page.keyboard.press( 'Escape' )
		} else {
			report.notFound.push( 'icon picker button' )
		}
	}

	// 4. Design Library modal and each of its tabs.
	await openEditor( page, editUrl )
	await page.setViewportSize( { width: 1440, height: 900 } )
	const dl = page.locator( '.ugb-insert-library-button' ).first()
	if ( await dl.count() ) {
		await dl.click()
		await page.waitForSelector( '.components-modal__frame', { timeout: 30000 } )
		await settle( page, { quiet: 800, max: 12000 } )
		await page.locator( '.components-modal__frame' ).screenshot( { path: shot( 'design-library-modal' ) } )
		// The modal's tabs (Patterns / Pages / Saved) are text buttons in the modal header.
		const TAB_SEL = '.components-modal__frame [role="tab"], .components-modal__header button'
		const tabs = await page.$$eval( TAB_SEL, b => b.map( x => x.textContent.trim() ).filter( Boolean ) )
		S.designLibraryTabs = tabs
		for ( let t = 0; t < tabs.length; t++ ) {
			await page.locator( TAB_SEL ).filter( { hasText: tabs[ t ] } ).first().click()
			await settle( page, { max: 6000 } )
			await page.locator( '.components-modal__frame' ).screenshot( { path: shot( 'design-library-tab' + t + '-' + tabs[ t ].toLowerCase().replace( /[^a-z0-9]+/g, '-' ) ) } )
		}
		await page.keyboard.press( 'Escape' )
	} else {
		report.notFound.push( 'design library button' )
	}
	await editorErrors( page, 'designLibraryErrors', S )

	// 5. Block inserter, searched for Stackable blocks.
	await openEditor( page, editUrl )
	const ins = page.locator( 'button[aria-label="Block Inserter"], button[aria-label="Toggle block inserter"]' ).first()
	if ( await ins.count() ) {
		await ins.click()
		await settle( page, { max: 1500 } )
		await page.keyboard.type( 'stackable' )
		await settle( page, { max: 2500 } )
		const panel = page.locator( '.block-editor-inserter__menu, .editor-inserter-sidebar' ).first()
		if ( await panel.count() ) {
			await panel.screenshot( { path: shot( 'inserter-stackable' ) } )
		}
	}

	// 6. First-run guided tour (reset the "seen" list, screenshot, then restore it).
	const saved = await page.evaluate( () => wp.apiFetch( { path: '/wp/v2/settings' } ).then( s => s.stackable_guided_tour_states /* eslint-disable-line camelcase */ ) )
	if ( saved !== undefined ) {
		await page.evaluate( () => wp.apiFetch( {
			path: '/wp/v2/settings', method: 'POST', data: { stackable_guided_tour_states: [] }, // eslint-disable-line camelcase,
		} ) )
		await page.goto( BASE + '/wp-admin/post-new.php?post_type=page' )
		await page.waitForSelector( 'iframe[name="editor-canvas"], .editor-styles-wrapper', { timeout: 90000 } )
		await settle( page, { max: 6000 } )
		await page.screenshot( { path: shot( 'guided-tour-editor' ) } )
		await page.evaluate( s => wp.apiFetch( {
			path: '/wp/v2/settings', method: 'POST', data: { stackable_guided_tour_states: s }, // eslint-disable-line camelcase,
		} ), saved )
	} else {
		report.notFound.push( 'guided tour setting' )
	}
}

// Opening the Design System sidebar for the first time must not change the canvas.
// The canvas is shot with the (same width) Settings sidebar open, then right after switching to the DS sidebar.
async function captureDsFlash( page ) {
	report.dsFlash = {}
	for ( const slug of [ 'design-system', 'all-blocks-schemes', 'all-blocks-styled' ] ) {
		if ( ! ids[ slug ] ) {
			continue
		}
		await openEditor( page, BASE + '/wp-admin/post.php?post=' + ids[ slug ] + '&action=edit' )
		await page.evaluate( () => wp.data.dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/document' ) )
		await page.setViewportSize( { width: 1440, height: 2400 } )
		await settle( page, { max: 2500 } )
		const canvas = canvasLocator( page )
		await canvas.screenshot( { path: shot( 'dsflash-' + slug + '-0-before' ) } )
		await page.locator( 'button[aria-label="Stackable Design System"]' ).first().click()
		for ( const ms of [ 300, 1500, 5000 ] ) {
			await page.waitForTimeout( ms === 300 ? 300 : ms - 300 )
			await canvas.screenshot( { path: shot( 'dsflash-' + slug + '-' + ms + 'ms' ) } )
		}
		await page.evaluate( () => wp.data.dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/document' ) )
		await settle( page, { max: 2500 } )
		await canvas.screenshot( { path: shot( 'dsflash-' + slug + '-9-after-closing' ) } )
		await page.setViewportSize( { width: 1440, height: 900 } )
	}
}

// Every Stackable wp-admin page, and every tab inside the settings page.
async function captureAdmin( page ) {
	await page.goto( BASE + '/wp-admin/' )
	await page.screenshot( { path: shot( 'admin-dashboard' ), fullPage: true } )
	const links = await page.$$eval( '#adminmenu a', as => [ ...new Set( as.map( a => a.href ).filter( h => /stackable/.test( h ) ) ) ] )
	report.admin.links = links
	for ( const href of links ) {
		const name = 'admin-' + ( new URL( href ).searchParams.get( 'page' ) || 'x' )
		await page.goto( href )
		await page.addStyleTag( { content: FREEZE_CSS } )
		await settle( page, { max: 4000 } )
		await page.screenshot( { path: shot( name ), fullPage: true } )
		// Settings tabs are buttons/links in the admin page's sidebar navigation.
		const tabs = await page.$$eval( '.s-sidenav a, .s-sidenav button, [class*="admin-sidebar"] a, [class*="settings-nav"] button', b => b.map( x => x.textContent.trim() ).filter( l => l && ! /^save/i.test( l ) ) )
		report.admin[ name ] = tabs
		for ( let t = 0; t < tabs.length; t++ ) {
			const loc = page.locator( '.s-sidenav a, .s-sidenav button, [class*="admin-sidebar"] a, [class*="settings-nav"] button' ).nth( t )
			await loc.click().catch( () => {} )
			await settle( page, { max: 2000 } )
			await page.screenshot( { path: shot( name + '-tab-' + tabs[ t ].toLowerCase().replace( /[^a-z0-9]+/g, '-' ).slice( 0, 40 ) ), fullPage: true } )
		}
	}
	await page.goto( BASE + '/wp-admin/plugins.php' )
	await page.screenshot( { path: shot( 'admin-plugins' ), fullPage: true } )
	await editorErrors( page, 'adminErrors', report.admin )
}

// Full site editor: a page with Stackable blocks shown inside the site editor, and the page template.
async function captureSite( page ) {
	const id = ids[ 'all-blocks-styled' ]
	for ( const [ name, url ] of [
		[ 'site-editor-page', BASE + '/wp-admin/site-editor.php?postType=page&postId=' + id + '&canvas=edit' ],
		[ 'site-editor-template-page', BASE + '/wp-admin/site-editor.php?postType=wp_template&postId=twentytwentyfive%2F%2Fpage&canvas=edit' ],
	] ) {
		try {
			await openEditor( page, url )
			await closeSidebars( page )
			report.site[ name ] = await shootCanvas( page, name, 9000 )
			const ds = page.locator( 'button[aria-label="Stackable Design System"]' ).first()
			report.site[ name ].designSystemButton = !! await ds.count()
			if ( name === 'site-editor-page' && await ds.count() ) {
				await ds.click()
				await settle( page, { max: 3000 } )
				await sidebarShot( page, 'site-editor-ds-sidebar' )
			}
		} catch ( e ) {
			report.site[ name ] = { error: e.message.slice( 0, 200 ) }
		}
	}
	await editorErrors( page, 'siteErrors', report.site )
}

( async () => {
	const { browser, page } = await launch()
	await login( page, BASE )
	const steps = {
		pages: capturePages, responsive: captureResponsive, surfaces: captureSurfaces, dsflash: captureDsFlash, admin: captureAdmin, site: captureSite,
	}
	for ( const p of parts ) {
		const start = Date.now()
		try {
			await steps[ p ]( page )
		} catch ( e ) {
			report[ p + 'Error' ] = e.message.slice( 0, 300 )
			await page.setViewportSize( { width: 1440, height: 900 } ).catch( () => {} )
		}
		partSeconds[ p ] = Math.round( ( Date.now() - start ) / 100 ) / 10
	}
	report.partSeconds = partSeconds
	fs.writeFileSync( path.join( OUT, 'capture-report.json' ), JSON.stringify( report, null, 1 ) )
	console.log( 'captured', fs.readdirSync( OUT ).filter( f => f.endsWith( '.png' ) ).length, 'images; errors:', Object.keys( report ).filter( k => k.endsWith( 'Error' ) ).join( ',' ) || 'none', '; seconds per part:', JSON.stringify( partSeconds ) )
	await browser.close()
} )()
