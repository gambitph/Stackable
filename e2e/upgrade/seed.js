/* eslint-disable no-console -- command line tool: progress output is intended */
/**
 * Step 1 (old plugin active): create and save the content fixture.
 * Usage: node seed.js <base-url> <out-dir>
 * Writes <out-dir>/pages.json ({ slug: postId }) and <out-dir>/seed-report.json.
 */
const fs = require( 'fs' )
const path = require( 'path' )
const {
	launch, login, openEditor, blockHealth, settle,
} = require( './lib/browser' )
const {
	FIXTURES, PAGES, VARIANTS, fixturePath,
} = require( './lib/content' )

const [ , , BASE, OUT ] = process.argv
const blockStyles = JSON.parse( fs.readFileSync( path.join( FIXTURES, 'design-system-options.json' ), 'utf8' ) ).stackable_global_block_styles || {}

// Selects every block once (Stackable builds some styles on select), then saves and waits.
async function selectAllAndSave( page, title ) {
	await page.evaluate( () => {
		const ed = wp.data.dispatch( 'core/block-editor' )
		const walk = list => list.forEach( b => {
			ed.selectBlock( b.clientId )
			walk( b.innerBlocks )
		} )
		walk( wp.data.select( 'core/block-editor' ).getBlocks() )
		ed.clearSelectedBlock()
	} )
	await settle( page, { quiet: 600, max: 3000 } )
	await page.evaluate( t => {
		wp.data.dispatch( 'core/editor' ).editPost( { title: t, status: 'publish' } )
		return wp.data.dispatch( 'core/editor' ).savePost()
	}, title )
	await page.waitForFunction( () => ! wp.data.select( 'core/editor' ).isSavingPost() && ! wp.data.select( 'core/editor' ).isEditedPostDirty(), null, { timeout: 60000 } )
	return page.evaluate( () => wp.data.select( 'core/editor' ).getCurrentPostId() )
}

// Inserts every top-level Stackable block, then styles it with a variant from lib/content.js.
async function buildGenerated( page, variantName ) {
	await page.evaluate( () => {
		const names = wp.blocks.getBlockTypes()
			.filter( t => t.name.startsWith( 'stackable/' ) && ! t.parent && ! ( t.ancestor ) && t.supports?.inserter !== false )
			.map( t => t.name )
			.filter( n => ! [ 'stackable/design-library', 'stackable/load-more', 'stackable/pagination' ].includes( n ) )
		wp.data.dispatch( 'core/block-editor' ).resetBlocks( names.map( n => wp.blocks.createBlock( n ) ) )
	} )
	// Block templates (inner blocks) fill in after the blocks mount.
	await settle( page, { quiet: 600, max: 8000 } )
	return page.evaluate( ( { v, styles } ) => {
		const sel = wp.data.select( 'core/block-editor' )
		const ed = wp.data.dispatch( 'core/block-editor' )
		// Only set an attribute that exists on the block, with a value of the right type.
		const setTyped = ( block, values ) => {
			const defs = wp.blocks.getBlockType( block.name )?.attributes || {}
			const next = {}
			Object.entries( values ).forEach( ( [ k, val ] ) => {
				const type = defs[ k ]?.type
				if ( ! type ) {
					return
				}
				const isObj = typeof val === 'object'
				if ( ( type === 'object' ) !== isObj ) {
					return
				}
				next[ k ] = type === 'number' ? Number( val ) : type === 'string' ? String( val ) : type === 'boolean' ? !! val : val
			} )
			if ( styles[ block.name ] && styles[ block.name ][ 0 ] ) {
				next.className = styles[ block.name ][ 0 ].slug
			}
			ed.updateBlockAttributes( block.clientId, next )
			return Object.keys( next ).length
		}
		let count = 0
		const walk = list => list.forEach( b => {
			count += setTyped( b, v.all )
			walk( b.innerBlocks )
		} )
		sel.getBlocks().forEach( b => {
			count += setTyped( b, v.top )
			walk( b.innerBlocks )
		} )
		return { blocks: sel.getBlocks().length, attributesSet: count }
	}, { v: VARIANTS[ variantName ], styles: variantName === 'schemes' ? blockStyles : {} } )
}

// Opens the Design Library, picks a few designs and inserts them (like a user would).
async function buildFromDesignLibrary( page, report ) {
	await page.locator( '.ugb-insert-library-button' ).first().click()
	await page.waitForSelector( '.components-modal__frame', { timeout: 30000 } )
	await settle( page, { quiet: 600, max: 10000 } )
	const picked = await page.evaluate( () => {
		const modal = document.querySelector( '.components-modal__frame' )
		const items = [ ...modal.querySelectorAll( '[class*="design-library-item"]:not([class*="__"]), .ugb-design-library-item' ) ]
		const clickable = items.filter( i => ! /premium|pro/i.test( i.className ) || true ).slice( 0, 6 )
		clickable.forEach( i => ( i.querySelector( 'button, input[type=checkbox]' ) || i ).click() )
		return clickable.length
	} )
	report.designLibraryPicked = picked
	await settle( page, { quiet: 600, max: 3000 } )
	const add = page.locator( '.components-modal__frame button' ).filter( { hasText: /^(Add|Insert)/i } ).first()
	if ( picked && await add.count() ) {
		await add.click()
		await settle( page, { quiet: 600, max: 15000 } )
	}
	return page.evaluate( () => wp.data.select( 'core/block-editor' ).getBlocks().length )
}

( async () => {
	fs.mkdirSync( OUT, { recursive: true } )
	const { browser, page } = await launch()
	await login( page, BASE )
	const ids = {}
	const report = {}
	for ( const p of PAGES ) {
		try {
			await openEditor( page, BASE + '/wp-admin/post-new.php?post_type=page' )
			if ( p.file ) {
				const html = fs.readFileSync( fixturePath( p.file ), 'utf8' )
				await page.evaluate( h => wp.data.dispatch( 'core/block-editor' ).resetBlocks( wp.blocks.parse( h ) ), html )
				await settle( page, { quiet: 600, max: 4000 } )
			} else if ( p.generated ) {
				report[ p.slug + ':generated' ] = await buildGenerated( page, p.generated )
			} else if ( p.designLibrary ) {
				report[ p.slug + ':blocks' ] = await buildFromDesignLibrary( page, report )
			}
			// Health before saving: did the OLD editor accept the fixture?
			report[ p.slug ] = await blockHealth( page )
			ids[ p.slug ] = await selectAllAndSave( page, p.title )
		} catch ( e ) {
			report[ p.slug + ':error' ] = e.message.slice( 0, 300 )
		}
	}
	report.errors = page.errorsSeen.slice( 0, 30 )
	fs.writeFileSync( path.join( OUT, 'pages.json' ), JSON.stringify( ids, null, 1 ) )
	fs.writeFileSync( path.join( OUT, 'seed-report.json' ), JSON.stringify( report, null, 1 ) )
	console.log( 'seeded', Object.keys( ids ).length, 'pages;', Object.keys( report ).filter( k => k.endsWith( ':error' ) ).length, 'errors' )
	await browser.close()
} )()
