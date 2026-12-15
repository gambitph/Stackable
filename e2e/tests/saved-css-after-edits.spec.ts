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

// Each Stackable block saves its CSS inside the post. If that saved CSS falls
// one edit behind, the frontend misses the latest change: change a setting,
// preview, and nothing changed; change another, preview, and only the first
// one shows. This test makes two changes in a row, checks the frontend after
// each one, and does it both through Preview and through Save. The last two
// changes are tablet and mobile settings, since the editor only builds the
// CSS for the device it is previewing. A second test saves right after each
// change (Ctrl+S or Preview with no pause, including a hover color) while the
// browser is slow to draw the next frame, like in a busy or background tab.

// Opens the post preview in a new tab with the editor's Preview button, the
// same way a user does (this autosaves the changes first).
const openPreview = async ( page: Page ) => {
	await page.getByRole( 'region', { name: 'Editor top bar' } ).getByRole( 'button', { name: 'View', exact: true } ).click()
	const [ preview ] = await Promise.all( [
		page.context().waitForEvent( 'page' ),
		page.getByRole( 'menuitem', { name: /Preview in new tab/ } ).click(),
	] )
	await preview.waitForLoadState()
	return preview
}

// Saves the post with the Save button and opens it on the frontend.
const saveAndView = async ( page: Page, link: string ) => {
	await page.getByRole( 'region', { name: 'Editor top bar' } ).getByRole( 'button', { name: /^(Save|Update)$/ } ).click()
	await expect( page.getByRole( 'region', { name: 'Editor top bar' } ).getByRole( 'button', { name: /^(Saved|Save|Update)$/ } ) ).toBeVisible()
	await page.waitForFunction( () => ! window.wp.data.select( 'core/editor' ).isSavingPost() && ! window.wp.data.select( 'core/editor' ).isEditedPostDirty() )
	const frontend = await page.context().newPage()
	await frontend.goto( link )
	return frontend
}

// Saves the post with Ctrl+S (Cmd+S on a Mac) right away, with focus still in
// the sidebar, and opens it on the frontend.
const saveWithShortcutAndView = async ( page: Page, link: string ) => {
	await page.keyboard.press( 'ControlOrMeta+s' )
	await page.waitForFunction( () => ! window.wp.data.select( 'core/editor' ).isSavingPost() && ! window.wp.data.select( 'core/editor' ).isEditedPostDirty() )
	const frontend = await page.context().newPage()
	await frontend.goto( link )
	return frontend
}

// Makes the editor's animation frames run 2 seconds late, like in a busy or
// background browser tab, so the save below surely happens before the next
// frame. Blocks used to write their new CSS on the next frame, so a save
// before it stored the previous CSS. Returns a function that undoes this.
const delayAnimationFrames = async ( page: Page ) => {
	await page.evaluate( () => {
		const { requestAnimationFrame, cancelAnimationFrame } = window
		window.stkOriginalFrames = { requestAnimationFrame, cancelAnimationFrame }
		window.requestAnimationFrame = callback => window.setTimeout( () => requestAnimationFrame( callback ), 2000 )
		window.cancelAnimationFrame = id => window.clearTimeout( id )
	} )
	return () => page.evaluate( () => Object.assign( window, window.stkOriginalFrames ) )
}

// The heading's text on a frontend page.
const headingText = ( frontend: Page, uniqueId: string ) => frontend.locator( `[data-block-id="${ uniqueId }"] .stk-block-heading__text` )

// Checks the heading's font size on a frontend page at a screen width. (It
// waits, since the theme animates font size changes after a resize.)
const expectFontSizeAt = async ( frontend: Page, uniqueId: string, width: number, fontSize: string ) => {
	await frontend.setViewportSize( { width, height: 900 } )
	await expect( headingText( frontend, uniqueId ) ).toHaveCSS( 'font-size', fontSize )
}

// Publishes a post with one heading, opens it again like an existing page,
// selects the heading and opens the Style tab of the sidebar.
const openSavedHeading = async ( {
	page, admin, editor, requestUtils, stackable,
} ) => {
	const post = await requestUtils.createPost( { title: 'Saved CSS After Edits', status: 'draft' } )
	await admin.editPost( String( post.id ) )
	await stackable.dismissToursAndNotices()
	await waitForBlockEditor( editor )
	await page.evaluate( () => {
		const heading = window.wp.blocks.createBlock( 'stackable/heading', { text: 'Edit me' } )
		window.wp.data.dispatch( 'core/block-editor' ).insertBlocks( [ heading ] )
	} )
	const { link } = await publishAndVisitFrontend( page, editor, requestUtils, admin )
	await admin.editPost( String( post.id ) )
	await waitForBlockEditor( editor )
	await assertNoBlockRecovery( editor )

	const clientId = await editor.canvas.locator( '[data-type="stackable/heading"]' ).getAttribute( 'data-block' )
	const { uniqueId } = await editor.getBlockAttributes( clientId )
	await stackable.selectBlockByClientId( clientId )
	await stackable.openInspectorTab( 'Style' )
	return {
		postId: post.id, link, uniqueId,
	}
}

test.describe( 'Saved block CSS after inspector changes', () => {
	let postId = null

	test.afterEach( async ( { requestUtils } ) => {
		if ( postId ) {
			await requestUtils.deletePost( postId ).catch( () => undefined )
		}
	} )

	test( 'the frontend shows every change after Preview and after Save', async ( {
		page,
		admin,
		editor,
		requestUtils,
		stackable,
	} ) => {
		const heading = await openSavedHeading( {
			page, admin, editor, requestUtils, stackable,
		} )
		postId = heading.postId
		const { link, uniqueId } = heading

		// Preview, change 1: the font size shows.
		await fillInspectorRange( page, 'Size', '37' )
		let frontend = await openPreview( page )
		await expect( headingText( frontend, uniqueId ) ).toHaveCSS( 'font-size', '37px' )
		await frontend.close()

		// Preview, change 2: the color shows, and the font size is still there.
		await pickFirstColor( page, 'ff0000' )
		frontend = await openPreview( page )
		await expect( headingText( frontend, uniqueId ) ).toHaveCSS( 'color', 'rgb(255, 0, 0)' )
		await expect( headingText( frontend, uniqueId ) ).toHaveCSS( 'font-size', '37px' )
		await frontend.close()

		// Save, change 3: a tablet font size (set while previewing Tablet).
		await page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Tablet' ) )
		await fillInspectorRange( page, 'Size', '29' )
		frontend = await saveAndView( page, link )
		await expectFontSizeAt( frontend, uniqueId, 900, '29px' )
		await expectFontSizeAt( frontend, uniqueId, 1280, '37px' )
		await frontend.close()

		// Save, change 4: a mobile font size. Every earlier change still shows.
		await page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Mobile' ) )
		await fillInspectorRange( page, 'Size', '19' )
		frontend = await saveAndView( page, link )
		await expectFontSizeAt( frontend, uniqueId, 400, '19px' )
		await expectFontSizeAt( frontend, uniqueId, 900, '29px' )
		await expectFontSizeAt( frontend, uniqueId, 1280, '37px' )
		await expect( headingText( frontend, uniqueId ) ).toHaveCSS( 'color', 'rgb(255, 0, 0)' )
		await frontend.close()
	} )

	test( 'the frontend shows a change saved or previewed right after it', async ( {
		page,
		admin,
		editor,
		requestUtils,
		stackable,
	} ) => {
		const heading = await openSavedHeading( {
			page, admin, editor, requestUtils, stackable,
		} )
		postId = heading.postId
		const { link, uniqueId } = heading

		// Ctrl+S right after the change.
		let restoreFrames = await delayAnimationFrames( page )
		await fillInspectorRange( page, 'Size', '37' )
		let frontend = await saveWithShortcutAndView( page, link )
		await restoreFrames()
		await expectFontSizeAt( frontend, uniqueId, 1280, '37px' )
		await frontend.close()

		// Preview right after a tablet change.
		await page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Tablet' ) )
		restoreFrames = await delayAnimationFrames( page )
		await fillInspectorRange( page, 'Size', '29' )
		frontend = await openPreview( page )
		await restoreFrames()
		await expectFontSizeAt( frontend, uniqueId, 900, '29px' )
		await expectFontSizeAt( frontend, uniqueId, 1280, '37px' )
		await frontend.close()

		// Ctrl+S right after a mobile change. Every earlier change still shows.
		await page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Mobile' ) )
		restoreFrames = await delayAnimationFrames( page )
		await fillInspectorRange( page, 'Size', '19' )
		frontend = await saveWithShortcutAndView( page, link )
		await restoreFrames()
		await expectFontSizeAt( frontend, uniqueId, 400, '19px' )
		await expectFontSizeAt( frontend, uniqueId, 900, '29px' )
		await expectFontSizeAt( frontend, uniqueId, 1280, '37px' )
		await frontend.close()

		// Ctrl+S right after a hover color change (the sidebar's Hover state).
		await page.evaluate( () => {
			window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Desktop' )
			window.wp.data.dispatch( 'stackable/hover-state' ).updateHoverState( 'hover' )
		} )
		restoreFrames = await delayAnimationFrames( page )
		await pickFirstColor( page, '00ff22' )
		frontend = await saveWithShortcutAndView( page, link )
		await restoreFrames()
		await frontend.setViewportSize( { width: 1280, height: 900 } )
		await headingText( frontend, uniqueId ).hover()
		await expect( headingText( frontend, uniqueId ) ).toHaveCSS( 'color', 'rgb(0, 255, 34)' )
		await frontend.close()
	} )
} )
