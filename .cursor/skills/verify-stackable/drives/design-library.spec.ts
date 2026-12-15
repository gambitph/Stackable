import fs from 'fs'
import path from 'path'
import {
	test,
	expect,
	assertNoBlockRecovery,
	waitForBlockEditor,
	publishAndVisitFrontend,
	getEditorPostId,
} from '../../../../e2e/test-utils'
import { featureDir, writeSummary } from '../scripts/lib/evidence'
import { FRONTEND_VIEWPORTS, assertPageHasNoLicense } from './capture'

const openDesignLibrary = async page => {
	const tourClose = page.locator( '.ugb-tour-modal .components-modal__header button' ).first()
	if ( await tourClose.isVisible().catch( () => false ) ) {
		await tourClose.click()
	}
	await page.locator( '.ugb-insert-library-button' ).click()
	const modal = page.locator( '.ugb-modal-design-library' )
	await expect( modal ).toBeVisible()
	if ( await tourClose.isVisible().catch( () => false ) ) {
		await tourClose.click()
	}
	return modal
}

test( 'Design Library inserts a free pattern into the post', async ( {
	page,
	admin,
	editor,
	requestUtils,
	stackable,
} ) => {
	test.setTimeout( 180_000 )
	const dir = featureDir( 'design-library' )
	const summary: {
		feature: string;
		edition: string;
		status: 'pass' | 'fail';
		error?: string;
		values: Record<string, unknown>;
	} = {
		feature: 'design-library',
		edition: 'free',
		status: 'fail',
		values: {},
	}

	let postId: string | null = null

	try {
		await page.setViewportSize( { width: 1440, height: 1000 } )
		await admin.createNewPost( { title: 'Verify Design Library' } )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )

		const modal = await openDesignLibrary( page )
		const designsPanel = modal.locator( '.ugb-modal-design-library__designs' )
		await expect( designsPanel.locator( ':scope > .components-spinner' ) ).toHaveCount( 0, { timeout: 60_000 } )

		const planDropdown = page.locator( '.stk-design-library__header-settings' ).getByRole( 'button' ).filter( { hasText: /All|Free|Premium/ } )
		if ( await planDropdown.isVisible().catch( () => false ) ) {
			await planDropdown.click()
			await page.locator( '.stk-design-library__plan-dropdown' ).getByRole( 'button', { name: 'Free', exact: true } ).click()
			await expect( designsPanel.locator( ':scope > .components-spinner' ) ).toHaveCount( 0, { timeout: 60_000 } )
		}

		const firstDesign = page.locator( '.ugb-design-library-item:not(.ugb--is-premium)' ).first()
		await expect( firstDesign ).toBeVisible( { timeout: 60_000 } )
		const designLabel = ( await firstDesign.innerText() ).split( '\n' )[ 0 ].trim()
		await firstDesign.click()
		await expect( firstDesign ).toHaveClass( /ugb--is-toggled/ )
		await page.locator( '.ugb-modal-design-library__footer .ugb-modal-design-library__add-multi' ).click()
		await expect( page.locator( '.ugb-modal-design-library' ) ).toHaveCount( 0, { timeout: 60_000 } )

		const inserted = editor.canvas.locator( '[data-type^="stackable/"]' ).first()
		await expect( inserted ).toBeVisible( { timeout: 60_000 } )
		const blockName = await inserted.getAttribute( 'data-type' )
		const clientId = await inserted.getAttribute( 'data-block' )
		const attributes = await editor.getBlockAttributes( clientId )

		await assertPageHasNoLicense( page )
		await page.screenshot( { path: path.join( dir, 'editor.png' ) } )
		fs.writeFileSync( path.join( dir, 'attributes.json' ), JSON.stringify( {
			designLabel,
			blockName,
			uniqueId: attributes?.uniqueId || '',
		}, null, 2 ) )

		await editor.saveDraft()
		postId = getEditorPostId( editor.page )
		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		fs.writeFileSync( path.join( dir, 'post-content.html' ), raw )
		expect( raw ).toContain( 'wp:stackable/' )

		await admin.editPost( String( postId ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )
		await assertNoBlockRecovery( editor )

		const frontend = await publishAndVisitFrontend( page, editor, requestUtils, admin )
		const uniqueId = attributes?.uniqueId || ''
		const viewports: Record<string, { found: boolean; color: string }> = {}
		for ( const [ name, size ] of Object.entries( FRONTEND_VIEWPORTS ) ) {
			await page.setViewportSize( size )
			await assertPageHasNoLicense( page )
			await page.screenshot( { path: path.join( dir, `frontend-${ name }.png` ) } )
			const target = uniqueId
				? page.locator( `[data-block-id="${ uniqueId }"]` )
				: page.locator( '[class*="wp-block-stackable-"]' ).first()
			await expect( target.first() ).toBeVisible()
			viewports[ name ] = await target.first().evaluate( el => ( {
				found: true,
				color: getComputedStyle( el ).color,
			} ) )
		}
		fs.writeFileSync( path.join( dir, 'computed-css.json' ), JSON.stringify( viewports, null, 2 ) )

		summary.values = {
			designLabel,
			blockName,
			uniqueId,
			postId,
			savedContainsStackableBlock: true,
			reloadHasInvalidBlock: false,
			viewports,
			link: frontend.link,
			sideEffect: 'a free Design Library pattern is inserted, saved, and visible on the published page',
		}
		summary.status = 'pass'
	} catch ( error ) {
		summary.error = error instanceof Error ? error.message : String( error )
		await page.screenshot( { path: path.join( dir, 'failure.png' ) } ).catch( () => undefined )
		throw error
	} finally {
		writeSummary( dir, summary )
		if ( postId ) {
			await requestUtils.deletePost( postId ).catch( () => undefined )
		}
	}
} )
