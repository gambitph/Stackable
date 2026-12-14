import {
	expect,
	test,
} from 'e2e/test-utils'
import {
	clearHeading2Transform,
	forEachViewport,
	openPostInEditor,
	publishEditedPost,
} from './support'

const HEADING = 'Design system heading'

const heading2Control = page => page.locator( '.ugb-global-settings-typography-control' ).nth( 1 )

const closeTypographyPopover = async page => {
	const popover = page.locator( '.stk-popover' )
	if ( await popover.count() === 0 ) {
		return
	}
	await heading2Control( page ).locator( '.components-base-control__field > .ugb-button-icon-control__wrapper > .components-button' ).click()
	await expect( popover ).toHaveCount( 0 )
}

test( 'Global Typography uppercase applies to a Heading block', async ( {
	page,
	editor,
	requestUtils,
	stackable,
	admin,
} ) => {
	let postId: string | null = null

	try {
		await clearHeading2Transform( requestUtils )
		const post = await requestUtils.createPost( {
			title: 'Verify Design System',
			status: 'draft',
			content: '',
		} )
		postId = String( post.id )
		await openPostInEditor( page, editor, stackable, postId )

		const settingsLoaded = page.waitForResponse( response =>
			response.url().includes( '/wp-json/stackable/v3/settings' ) &&
			response.request().method() === 'GET' &&
			response.ok()
		)
		await page.getByLabel( 'Stackable Design System' ).click()
		await settingsLoaded
		await page.getByRole( 'button', { name: 'Global Typography' } ).click()

		const sample = page.getByRole( 'heading', { name: 'Heading 2' } )
		await expect( sample ).toBeVisible()
		const heading2 = heading2Control( page )
		await heading2.locator( '.components-base-control__field > .ugb-button-icon-control__wrapper > .components-button' ).click()
		const typographySaved = page.waitForResponse( response =>
			response.url().includes( '/wp-json/wp/v2/settings' ) &&
			response.request().method() === 'POST' &&
			response.ok()
		)
		const transform = page.locator( '.stk-popover .components-base-control' ).filter( { hasText: /Transform/ } )
		await transform.getByRole( 'listbox' ).selectOption( 'uppercase' )
		await typographySaved
		await expect( sample ).toHaveCSS( 'text-transform', 'uppercase' )
		await closeTypographyPopover( page )
		await page.keyboard.press( 'Escape' )

		await page.evaluate( text => {
			const { createBlock } = window.wp.blocks
			const { insertBlocks } = window.wp.data.dispatch( 'core/block-editor' )
			insertBlocks( createBlock( 'stackable/heading', {
				uniqueId: 'dsverify',
				text,
				textTag: 'h2',
			} ) )
		}, HEADING )

		const headingBlock = editor.canvas.locator( '[data-type="stackable/heading"]' ).first()
		await expect( headingBlock.locator( 'h2' ).first() ).toHaveCSS( 'text-transform', 'uppercase' )
		const attributes = await editor.getBlockAttributes( await headingBlock.getAttribute( 'data-block' ) )
		expect( attributes?.uniqueId ).toBe( 'dsverify' )

		const raw = await publishEditedPost( page, requestUtils, admin, postId )
		expect( raw ).toContain( 'wp:stackable/heading' )
		expect( raw ).toContain( HEADING )

		const frontendHeading = page.locator( '[data-block-id="dsverify"] h2' )
		await forEachViewport( page, async () => {
			await expect( frontendHeading ).toBeVisible()
			await expect( frontendHeading ).toHaveCSS( 'text-transform', 'uppercase' )
		} )
	} finally {
		await clearHeading2Transform( requestUtils )
		if ( postId ) {
			await requestUtils.deletePost( postId )
		}
	}
} )
