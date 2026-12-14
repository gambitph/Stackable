import {
	expect,
	test,
} from 'e2e/test-utils'
import {
	forEachViewport,
	openPostInEditor,
	publishEditedPost,
} from './support'

test( 'Design Library inserts a free pattern that stays valid', async ( {
	page,
	editor,
	requestUtils,
	stackable,
	admin,
} ) => {
	let postId: string | null = null

	try {
		const post = await requestUtils.createPost( {
			title: 'Verify Design Library',
			status: 'draft',
			content: '',
		} )
		postId = String( post.id )
		await openPostInEditor( page, editor, stackable, postId )

		await page.locator( '.ugb-insert-library-button' ).click()
		const modal = page.locator( '.ugb-modal-design-library' )
		await expect( modal ).toBeVisible()
		const designsPanel = modal.locator( '.ugb-modal-design-library__designs' )
		await expect( designsPanel.locator( ':scope > .components-spinner' ) ).toHaveCount( 0 )

		const planDropdown = page.locator( '.stk-design-library__header-settings' ).getByRole( 'button' ).filter( { hasText: /All|Free|Premium/ } )
		if ( await planDropdown.isVisible().catch( () => false ) ) {
			await planDropdown.click()
			await page.locator( '.stk-design-library__plan-dropdown' ).getByRole( 'button', { name: 'Free', exact: true } ).click()
			await expect( designsPanel.locator( ':scope > .components-spinner' ) ).toHaveCount( 0 )
		}

		const firstDesign = page.locator( '.ugb-design-library-item:not(.ugb--is-premium)' ).first()
		await expect( firstDesign ).toBeVisible()
		await firstDesign.click()
		await expect( firstDesign ).toHaveClass( /ugb--is-toggled/ )
		await page.locator( '.ugb-modal-design-library__footer .ugb-modal-design-library__add-multi' ).click()
		await expect( modal ).toHaveCount( 0 )

		const inserted = editor.canvas.locator( '[data-type^="stackable/"]' ).first()
		await expect( inserted ).toBeVisible()
		const blockName = await inserted.getAttribute( 'data-type' )
		expect( blockName?.startsWith( 'stackable/' ) ).toBe( true )
		const attributes = await editor.getBlockAttributes( await inserted.getAttribute( 'data-block' ) )
		const uniqueId = attributes?.uniqueId || ''
		expect( uniqueId ).toBeTruthy()

		const raw = await publishEditedPost( page, requestUtils, admin, postId )
		expect( raw ).toContain( 'wp:stackable/' )

		const target = page.locator( `[data-block-id="${ uniqueId }"]` )
		await forEachViewport( page, async () => {
			await expect( target ).toBeVisible()
			const color = await target.evaluate( el => getComputedStyle( el ).color )
			expect( color ).toBeTruthy()
		} )
	} finally {
		if ( postId ) {
			await requestUtils.deletePost( postId )
		}
	}
} )
