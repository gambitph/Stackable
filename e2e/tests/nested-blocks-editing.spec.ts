import { Page } from '@playwright/test'
import {
	test,
	expect,
	assertNoBlockRecovery,
	fillInspectorRange,
	publishAndVisitFrontend,
	pickFirstColor,
	waitForBlockEditor,
} from 'e2e/test-utils'

// A quick check that everyday editing still works on a page with nested
// Stackable blocks: typing, sidebar options, multi-select, undo and redo, the
// Table of Contents, saving and the frontend.
//
// The editor only builds a block's sidebar while it's selected, and blocks
// only watch the parent details they use, so this covers those paths too.

// Calls a `core/block-editor` action in the page, like the editor's own UI does.
const dispatchBlockEditor = ( page: Page, action: string, ...args ) =>
	page.evaluate( ( { _action, _args } ) => {
		window.wp.data.dispatch( 'core/block-editor' )[ _action ]( ..._args )
	}, { _action: action, _args: args } )

test.describe( 'Editing nested Stackable blocks', () => {
	let postId = null

	test.afterEach( async ( { requestUtils } ) => {
		if ( postId ) {
			await requestUtils.deletePost( postId ).catch( () => undefined )
		}
	} )

	test( 'typing, sidebar options, undo/redo, Table of Contents and saving work', async ( {
		page,
		admin,
		editor,
		requestUtils,
		stackable,
	} ) => {
		const post = await requestUtils.createPost( { title: 'Nested Blocks Editing', status: 'draft' } )
		postId = post.id
		await admin.editPost( String( post.id ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )

		// A Table of Contents, then two columns: a heading and two texts in the
		// first one, and a text in the second one.
		const ids = await page.evaluate( () => {
			const { createBlock } = window.wp.blocks
			const heading = createBlock( 'stackable/heading', { text: 'First heading' } )
			const text1 = createBlock( 'stackable/text', { text: 'Left text' } )
			const text2 = createBlock( 'stackable/text', { text: 'Middle text' } )
			const text3 = createBlock( 'stackable/text', { text: 'Right text' } )
			const toc = createBlock( 'stackable/table-of-contents' )
			// A uniqueId skips the Columns layout picker, which only shows for new, empty Columns.
			const columns = createBlock( 'stackable/columns', { uniqueId: 'e2e1c0l' }, [
				createBlock( 'stackable/column', {}, [ heading, text1, text2 ] ),
				createBlock( 'stackable/column', {}, [ text3 ] ),
			] )
			window.wp.data.dispatch( 'core/block-editor' ).insertBlocks( [ toc, columns ] )
			return {
				heading: heading.clientId, text1: text1.clientId, text2: text2.clientId, text3: text3.clientId, toc: toc.clientId,
			}
		} )

		const canvasBlock = ( clientId: string ) => editor.canvas.locator( `[data-block="${ clientId }"]` )
		// The editable text of a block (the block also holds extra editor UI, like the spacing handle).
		const textbox = ( clientId: string ) => canvasBlock( clientId ).locator( '[role="textbox"]' )
		const attributesOf = ( clientId: string ) => editor.getBlockAttributes( clientId )
		await expect( canvasBlock( ids.text3 ) ).toBeVisible()
		await assertNoBlockRecovery( editor )

		// The Table of Contents lists the heading, and follows when it's renamed.
		// It only updates itself while it's not selected.
		const toc = canvasBlock( ids.toc )
		await expect( toc.locator( 'li' ) ).toHaveText( [ 'First heading' ] )
		await dispatchBlockEditor( page, 'clearSelectedBlock' )
		await dispatchBlockEditor( page, 'updateBlockAttributes', ids.heading, { text: 'Renamed heading' } )
		await expect( toc.locator( 'li' ) ).toHaveText( [ 'Renamed heading' ] )

		// Typing in a block changes only that block.
		await textbox( ids.text1 ).click()
		await page.keyboard.press( 'End' )
		await page.keyboard.type( ' and more' )
		await expect( textbox( ids.text1 ) ).toHaveText( 'Left text and more' )
		await expect( textbox( ids.text2 ) ).toHaveText( 'Middle text' )
		await expect( textbox( ids.text3 ) ).toHaveText( 'Right text' )
		await expect( textbox( ids.heading ) ).toHaveText( 'Renamed heading' )

		// A sidebar option on the selected heading.
		await stackable.selectBlockByClientId( ids.heading )
		await stackable.openInspectorTab( 'Style' )
		await pickFirstColor( page, 'ff0000' )
		await expect( textbox( ids.heading ) ).toHaveCSS( 'color', 'rgb(255, 0, 0)' )
		await expect.poll( async () => ( await attributesOf( ids.heading ) ).textColor1 ).toBe( '#ff0000' )

		// Undo removes the color, redo brings it back.
		await page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).undo() )
		await expect.poll( async () => ( await attributesOf( ids.heading ) ).textColor1 ?? '' ).toBe( '' )
		await page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).redo() )
		await expect.poll( async () => ( await attributesOf( ids.heading ) ).textColor1 ).toBe( '#ff0000' )

		// With both texts in the first column selected, the sidebar shows and an
		// option changes both.
		await dispatchBlockEditor( page, 'multiSelect', ids.text1, ids.text2 )
		await stackable.openInspectorTab( 'Style' )
		await pickFirstColor( page, '0000ff' )
		await expect.poll( async () => ( await attributesOf( ids.text1 ) ).textColor1 ).toBe( '#0000ff' )
		await expect.poll( async () => ( await attributesOf( ids.text2 ) ).textColor1 ).toBe( '#0000ff' )

		await assertNoBlockRecovery( editor )

		// Everything shows on the frontend after saving.
		const { uniqueId: headingId } = await attributesOf( ids.heading )
		const { uniqueId: text2Id } = await attributesOf( ids.text2 )
		await publishAndVisitFrontend( page, editor, requestUtils, admin )

		const heading = page.locator( `[data-block-id="${ headingId }"]` )
		await expect( heading ).toHaveText( 'Renamed heading' )
		await expect( heading.locator( '.stk-block-heading__text' ) ).toHaveCSS( 'color', 'rgb(255, 0, 0)' )
		await expect( page.getByText( 'Left text and more' ) ).toBeVisible()
		await expect( page.getByText( 'Right text' ) ).toBeVisible()
		await expect( page.locator( `[data-block-id="${ text2Id }"] p` ) ).toHaveCSS( 'color', 'rgb(0, 0, 255)' )
		await expect( page.locator( '.stk-table-of-contents__table li' ) ).toHaveText( [ 'Renamed heading' ] )
	} )
	test( 'Timeline and Tabs keep their saved details in sync with their items', async ( {
		page,
		admin,
		editor,
		requestUtils,
		stackable,
	} ) => {
		const post = await requestUtils.createPost( { title: 'Timeline and Tabs', status: 'draft' } )
		postId = post.id
		await admin.editPost( String( post.id ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )

		const [ timeline1, timeline2, tabs ] = await page.evaluate( () => {
			const { createBlock } = window.wp.blocks
			const blocks = [ createBlock( 'stackable/timeline' ), createBlock( 'stackable/timeline' ), createBlock( 'stackable/tabs' ) ]
			window.wp.data.dispatch( 'core/block-editor' ).insertBlocks( blocks )
			return blocks.map( block => block.clientId )
		} )

		// Each timeline saves whether it's the last one in a row of timelines.
		const isLastFlags = ( clientIds: string[] ) => page.evaluate( _clientIds => {
			const { getBlockAttributes } = window.wp.data.select( 'core/block-editor' )
			return _clientIds.map( clientId => getBlockAttributes( clientId ).timelineIsLast )
		}, clientIds )
		await expect.poll( () => isLastFlags( [ timeline1, timeline2 ] ) ).toEqual( [ false, true ] )

		await dispatchBlockEditor( page, 'removeBlock', timeline2 )
		await expect.poll( () => isLastFlags( [ timeline1 ] ) ).toEqual( [ true ] )

		const timeline3 = await page.evaluate( () => {
			const block = window.wp.blocks.createBlock( 'stackable/timeline' )
			window.wp.data.dispatch( 'core/block-editor' ).insertBlock( block, 1 )
			return block.clientId
		} )
		await expect.poll( () => isLastFlags( [ timeline1, timeline3 ] ) ).toEqual( [ false, true ] )

		// Changing the number of tabs in the sidebar adds a label and a panel.
		const tabCounts = () => page.evaluate( tabsClientId => {
			const {
				getBlockAttributes, getBlockCount, getBlockName, getBlockOrder,
			} = window.wp.data.select( 'core/block-editor' )
			const [ labels, content ] = [ 'stackable/tab-labels', 'stackable/tab-content' ]
				.map( name => getBlockOrder( tabsClientId ).find( clientId => getBlockName( clientId ) === name ) )
			return { labels: getBlockAttributes( labels ).tabLabels.length, panels: getBlockCount( content ) }
		}, tabs )
		await expect.poll( tabCounts ).toEqual( { labels: 3, panels: 3 } )

		await dispatchBlockEditor( page, 'selectBlock', tabs )
		await stackable.openInspectorTab( 'Layout' )
		await fillInspectorRange( page, 'Tabs', '4' )
		await expect.poll( tabCounts ).toEqual( { labels: 4, panels: 4 } )

		await assertNoBlockRecovery( editor )
	} )
} )
