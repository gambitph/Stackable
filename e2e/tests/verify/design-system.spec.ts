import {
	expect,
	test,
} from 'e2e/test-utils'
import {
	clearHeading2Transform,
	forEachViewport,
	openPostInEditor,
	publishEditedPost,
	setHeading2TextTransform,
} from './support'

const HEADING = 'Design system heading'

test( 'Global Typography uppercase applies to a Heading block', async ( {
	page,
	editor,
	requestUtils,
	stackable,
	admin,
} ) => {
	let postId: string | null = null

	try {
		// The Design System click path is already covered in global-settings.spec.ts.
		// Seeding the option skips that panel and the settings request it waits on.
		await setHeading2TextTransform( requestUtils, 'uppercase' )
		const post = await requestUtils.createPost( {
			title: 'Verify Design System',
			status: 'draft',
			content: '',
		} )
		postId = String( post.id )

		// The editor applies typography after this GET, not when the option is saved.
		const settingsLoaded = page.waitForResponse( response =>
			response.url().includes( '/wp-json/stackable/v3/settings' ) &&
			response.request().method() === 'GET' &&
			response.ok()
		)
		await openPostInEditor( page, editor, stackable, postId, false )
		await settingsLoaded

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
