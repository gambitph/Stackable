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
import {
	COLUMNS_HEX,
	COLUMNS_RGB,
	assertPageHasNoLicense,
	captureFrontend,
	painted,
} from './capture'

const openInserter = async page => {
	const legacy = page.getByLabel( 'Toggle block inserter' )
	const current = page.getByRole( 'button', { name: 'Block Inserter', exact: true } )
	const button = await legacy.isVisible().catch( () => false ) ? legacy : current
	if ( await button.getAttribute( 'aria-pressed' ) !== 'true' ) {
		await button.click()
	}
}

test( 'Columns background is set in the inspector and paints on the frontend', async ( {
	page,
	admin,
	editor,
	requestUtils,
	stackable,
} ) => {
	test.setTimeout( 180_000 )
	const dir = featureDir( 'columns' )
	const summary: {
		feature: string;
		edition: string;
		status: 'pass' | 'fail';
		error?: string;
		values: Record<string, unknown>;
	} = {
		feature: 'columns',
		edition: 'free',
		status: 'fail',
		values: {},
	}

	let postId: string | null = null

	try {
		await page.setViewportSize( { width: 1440, height: 1000 } )
		await admin.createNewPost( { title: 'Verify Columns Background' } )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )

		await openInserter( page )
		const search = page.getByRole( 'searchbox', { name: 'Search' } )
		if ( await search.isVisible().catch( () => false ) ) {
			await search.fill( 'Columns' )
		}
		await page.locator( '.editor-block-list-item-stackable-columns' ).click()
		await page.keyboard.press( 'Escape' )

		await stackable.pickDefaultLayout( editor )
		await stackable.selectBlockByName( editor, 'stackable/columns' )
		await stackable.openInspectorTab( 'Style' )

		const panel = page.locator( '.ugb-block-background-panel' )
		await expect( panel ).toBeVisible()
		await panel.scrollIntoViewIfNeeded()
		const toggle = panel.locator( '.components-form-toggle__input' )
		if ( ! await toggle.isChecked() ) {
			await toggle.click( { force: true } )
		}
		const opened = () => panel.evaluate( el => el.classList.contains( 'is-opened' ) )
		if ( ! await opened() ) {
			await panel.locator( '.components-panel__body-toggle' ).click()
		}
		await expect.poll( opened ).toBe( true )

		const colorControl = panel.locator( '.stk-color-palette-control' ).filter( {
			has: page.locator( '.stk-control-label', { hasText: 'Background Color' } ),
		} )
		const colorToggle = colorControl.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
		await expect( colorToggle ).toBeVisible()
		await colorToggle.click()
		await page.getByLabel( 'Hex color' ).fill( 'e11d48' )
		await page.getByLabel( 'Hex color' ).blur()
		await page.keyboard.press( 'Escape' )

		const columns = editor.canvas.locator( '[data-type="stackable/columns"]' ).first()
		const clientId = await columns.getAttribute( 'data-block' )
		let uniqueId = ''
		await expect.poll( async () => {
			const attributes = await editor.getBlockAttributes( clientId )
			uniqueId = attributes?.uniqueId || ''
			return {
				hasBackground: attributes?.hasBackground === true,
				blockBackgroundColor: attributes?.blockBackgroundColor || '',
			}
		}, { timeout: 30_000 } ).toEqual( {
			hasBackground: true,
			blockBackgroundColor: COLUMNS_HEX,
		} )

		await assertPageHasNoLicense( page )
		await page.screenshot( { path: path.join( dir, 'editor.png' ) } )
		fs.writeFileSync( path.join( dir, 'attributes.json' ), JSON.stringify( {
			hasBackground: true,
			blockBackgroundColor: COLUMNS_HEX,
			uniqueId,
		}, null, 2 ) )

		await editor.saveDraft()
		postId = getEditorPostId( editor.page )
		expect( postId ).toBeTruthy()

		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		fs.writeFileSync( path.join( dir, 'post-content.html' ), raw )
		expect( raw ).toContain( 'wp:stackable/columns' )
		expect( raw.toLowerCase() ).toContain( 'e11d48' )

		await admin.editPost( String( postId ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )
		await assertNoBlockRecovery( editor )

		const frontend = await publishAndVisitFrontend( page, editor, requestUtils, admin )
		summary.values.link = frontend.link
		const block = page.locator( `[data-block-id="${ uniqueId }"]` )
		await expect( block ).toBeVisible()

		const css = await captureFrontend( page, dir, uniqueId, COLUMNS_HEX )
		const viewports = {
			desktop: painted( css.desktop, COLUMNS_RGB ),
			tablet: painted( css.tablet, COLUMNS_RGB ),
			mobile: painted( css.mobile, COLUMNS_RGB ),
		}
		summary.values = {
			blockBackgroundColor: COLUMNS_HEX,
			uniqueId,
			postId,
			savedContainsColor: true,
			reloadHasInvalidBlock: false,
			viewports,
			sideEffect: 'published Columns block paints the inspector background at desktop, tablet, and mobile',
		}
		expect( viewports ).toEqual( {
			desktop: true,
			tablet: true,
			mobile: true,
		} )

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
