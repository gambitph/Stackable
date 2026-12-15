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
import { insertStackableBlock } from './insert'

const TITLE = 'Verify accordion title'
const PANEL = 'Verify accordion panel'

test( 'Accordion panel stays closed until the title is clicked', async ( {
	page,
	admin,
	editor,
	requestUtils,
	stackable,
} ) => {
	test.setTimeout( 180_000 )
	const dir = featureDir( 'accordion' )
	const summary: {
		feature: string;
		edition: string;
		status: 'pass' | 'fail';
		error?: string;
		values: Record<string, unknown>;
	} = {
		feature: 'accordion',
		edition: 'free',
		status: 'fail',
		values: {},
	}

	let postId: string | null = null

	try {
		await page.setViewportSize( { width: 1440, height: 1000 } )
		await admin.createNewPost( { title: 'Verify Accordion' } )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )

		await insertStackableBlock( page, editor, stackable, 'Accordion', 'accordion' )
		const accordionBlock = editor.canvas.locator( '[data-type="stackable/accordion"]' ).first()
		const heading = accordionBlock.locator( '[data-type="stackable/heading"] [role="textbox"]' ).first()
		await heading.fill( TITLE )
		await accordionBlock.locator( '.stk-block-accordion__heading' ).click()
		await accordionBlock.locator( '[data-type="stackable/text"] [role="textbox"]' ).first().fill( PANEL, { force: true } )

		const clientId = await accordionBlock.getAttribute( 'data-block' )
		const attributes = await editor.getBlockAttributes( clientId )
		const uniqueId = attributes?.uniqueId || ''
		expect( uniqueId ).toBeTruthy()

		await assertPageHasNoLicense( page )
		await page.screenshot( { path: path.join( dir, 'editor.png' ) } )
		fs.writeFileSync( path.join( dir, 'attributes.json' ), JSON.stringify( {
			uniqueId,
			title: TITLE,
		}, null, 2 ) )

		await editor.saveDraft()
		postId = getEditorPostId( editor.page )
		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		fs.writeFileSync( path.join( dir, 'post-content.html' ), raw )
		expect( raw ).toContain( 'wp:stackable/accordion' )
		expect( raw ).toContain( TITLE )

		await admin.editPost( String( postId ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )
		await assertNoBlockRecovery( editor )

		const frontend = await publishAndVisitFrontend( page, editor, requestUtils, admin )
		const accordion = page.locator( `details.stk-block-accordion[data-block-id="${ uniqueId }"], [data-block-id="${ uniqueId }"] details.stk-block-accordion` ).first()
		await expect( accordion ).toBeVisible()
		await expect( accordion.getByText( PANEL ) ).toBeHidden()

		const viewports: Record<string, { openBefore: string | null; openAfter: string | null; color: string }> = {}
		for ( const [ name, size ] of Object.entries( FRONTEND_VIEWPORTS ) ) {
			await page.setViewportSize( size )
			await page.reload()
			await assertPageHasNoLicense( page )
			const details = page.locator( 'details.stk-block-accordion' ).first()
			await expect( details ).toBeVisible()
			await expect( details.getByText( PANEL ) ).toBeHidden()
			const openBefore = await details.getAttribute( 'open' )
			await details.locator( 'summary' ).first().click()
			await expect( details ).toHaveAttribute( 'open', '' )
			await expect( details.getByText( PANEL ) ).toBeVisible()
			const color = await details.locator( 'summary' ).first().evaluate( el => getComputedStyle( el ).color )
			viewports[ name ] = {
				openBefore,
				openAfter: await details.getAttribute( 'open' ),
				color,
			}
			await page.screenshot( { path: path.join( dir, `frontend-${ name }.png` ) } )
		}
		fs.writeFileSync( path.join( dir, 'computed-css.json' ), JSON.stringify( viewports, null, 2 ) )

		summary.values = {
			uniqueId,
			postId,
			savedContainsAccordion: true,
			reloadHasInvalidBlock: false,
			viewports,
			link: frontend.link,
			sideEffect: 'the panel text is hidden until the title is clicked, at desktop, tablet, and mobile',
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
