import { Page } from '@playwright/test'
import {
	assertNoBlockRecovery,
	expect,
	test,
} from 'e2e/test-utils'
import { mockDesignLibraryRest } from 'e2e/test-utils/mock-design-library'
import {
	expectNoInvalidBlocks,
	forEachViewport,
	openPostInEditor,
	publishEditedPost,
} from './support'

const dismissTourIfPresent = async ( page: Page ) => {
	const tourClose = page.locator( '.ugb-tour-modal .components-modal__header button' ).first()
	if ( await tourClose.isVisible().catch( () => false ) ) {
		await tourClose.click()
	}
}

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
		await openPostInEditor( page, editor, stackable, postId, false )

		// The fixture answers the library request in the browser. Without it, Playground builds the library JSON.
		await mockDesignLibraryRest( page )
		await page.locator( '.ugb-insert-library-button' ).click()
		const modal = page.locator( '.ugb-modal-design-library' )
		await expect( modal ).toBeVisible()
		// The library tour can open over the design list and intercept the next click.
		await dismissTourIfPresent( page )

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
		await assertNoBlockRecovery( editor )
		await expectNoInvalidBlocks( page )

		const raw = await publishEditedPost( page, requestUtils, admin, postId )
		expect( raw ).toContain( 'wp:stackable/' )

		const target = page.locator( `[data-block-id="${ uniqueId }"]` )
		await forEachViewport( page, async () => {
			await expect( target ).toBeVisible()
		} )
	} finally {
		if ( postId ) {
			await requestUtils.deletePost( postId )
		}
	}
} )
