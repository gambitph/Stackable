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

const setHeading2Uppercase = async page => {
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
	if ( await sample.evaluate( el => getComputedStyle( el ).textTransform ) === 'uppercase' ) {
		return
	}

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
}

const resetHeading2 = async page => {
	const settingsLoaded = page.waitForResponse( response =>
		response.url().includes( '/wp-json/stackable/v3/settings' ) &&
		response.request().method() === 'GET' &&
		response.ok()
	).catch( () => undefined )
	const designSystem = page.getByLabel( 'Stackable Design System' )
	if ( ! await designSystem.isVisible().catch( () => false ) ) {
		return
	}
	await designSystem.click()
	await settingsLoaded
	const panel = page.getByRole( 'button', { name: 'Global Typography', exact: true } )
	if ( await panel.isVisible().catch( () => false ) && await panel.getAttribute( 'aria-expanded' ) !== 'true' ) {
		await panel.click()
	}
	const heading2 = page.locator( '.ugb-global-settings-typography-control' ).nth( 1 )
	const reset = heading2.getByLabel( 'Reset' )
	if ( ! await reset.isVisible().catch( () => false ) ) {
		return
	}
	const resetRequest = page.waitForResponse( response =>
		response.url().includes( '/wp-json/wp/v2/settings' ) &&
		response.request().method() === 'POST' &&
		response.ok()
	)
	await reset.click()
	await resetRequest
}

test( 'Global Typography uppercase applies to a Heading block', async ( {
	page,
	admin,
	editor,
	requestUtils,
	stackable,
} ) => {
	test.setTimeout( 180_000 )
	const dir = featureDir( 'design-system' )
	const summary: {
		feature: string;
		edition: string;
		status: 'pass' | 'fail';
		error?: string;
		values: Record<string, unknown>;
	} = {
		feature: 'design-system',
		edition: 'free',
		status: 'fail',
		values: {},
	}

	let postId: string | null = null

	try {
		await page.setViewportSize( { width: 1440, height: 1000 } )
		await admin.createNewPost( { title: 'Verify Design System' } )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )

		await setHeading2Uppercase( page )
		await closeTypographyPopover( page )
		await page.keyboard.press( 'Escape' )
		await page.getByLabel( 'Settings', { exact: true } ).click()

		const inserter = page.getByRole( 'button', { name: 'Block Inserter', exact: true } )
		await inserter.click( { timeout: 15_000 } )
		const search = page.getByRole( 'searchbox', { name: 'Search' } )
		await expect( search ).toBeVisible( { timeout: 15_000 } )
		await search.click()
		await search.fill( 'Heading' )
		if ( await search.inputValue() !== 'Heading' ) {
			await search.pressSequentially( 'Heading' )
		}
		const candidates = page.locator( '.block-editor-block-types-list__item' )
		await expect( candidates.first() ).toBeVisible( { timeout: 10_000 } )
		const count = await candidates.count()
		let clicked = false
		for ( let i = 0; i < count; i++ ) {
			const item = candidates.nth( i )
			const cls = ( await item.getAttribute( 'class' ) ) || ''
			if ( cls.includes( 'stackable-heading' ) ) {
				await item.click()
				clicked = true
				break
			}
		}
		if ( ! clicked ) {
			const dump = []
			for ( let i = 0; i < Math.min( count, 4 ); i++ ) {
				const item = candidates.nth( i )
				dump.push( `${ ( await item.innerText() ).split( '\n' )[ 0 ] } :: ${ await item.getAttribute( 'class' ) }` )
			}
			throw new Error( dump.join( ' || ' ) )
		}
		await page.keyboard.press( 'Escape' )
		await stackable.pickDefaultLayout( editor )
		const headingBlock = editor.canvas.locator( '[data-type="stackable/heading"]' ).first()
		await headingBlock.locator( '[role="textbox"]' ).first().fill( HEADING )

		const text = headingBlock.locator( 'h2' ).first()
		await expect( text ).toHaveCSS( 'text-transform', 'uppercase' )

		const clientId = await headingBlock.getAttribute( 'data-block' )
		const attributes = await editor.getBlockAttributes( clientId )
		const uniqueId = attributes?.uniqueId || ''
		expect( uniqueId ).toBeTruthy()

		await assertPageHasNoLicense( page )
		await page.screenshot( { path: path.join( dir, 'editor.png' ) } )
		fs.writeFileSync( path.join( dir, 'attributes.json' ), JSON.stringify( {
			uniqueId,
			text: attributes?.text,
			editorTextTransform: 'uppercase',
		}, null, 2 ) )

		await editor.saveDraft()
		postId = getEditorPostId( editor.page )
		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		fs.writeFileSync( path.join( dir, 'post-content.html' ), raw )
		expect( raw ).toContain( 'wp:stackable/heading' )
		expect( raw ).toContain( HEADING )

		await admin.editPost( String( postId ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )
		await assertNoBlockRecovery( editor )

		const frontend = await publishAndVisitFrontend( page, editor, requestUtils, admin )
		const viewports: Record<string, { text: string; textTransform: string; fontSize: string }> = {}
		for ( const [ name, size ] of Object.entries( FRONTEND_VIEWPORTS ) ) {
			await page.setViewportSize( size )
			await assertPageHasNoLicense( page )
			await page.screenshot( { path: path.join( dir, `frontend-${ name }.png` ) } )
			viewports[ name ] = await page.locator( `[data-block-id="${ uniqueId }"] h2` ).evaluate( el => {
				const style = getComputedStyle( el )
				return {
					text: ( el.textContent || '' ).trim(),
					textTransform: style.textTransform,
					fontSize: style.fontSize,
				}
			} )
			expect( viewports[ name ].textTransform ).toBe( 'uppercase' )
			expect( viewports[ name ].text.toLowerCase() ).toContain( HEADING.toLowerCase() )
		}
		fs.writeFileSync( path.join( dir, 'computed-css.json' ), JSON.stringify( viewports, null, 2 ) )

		summary.values = {
			uniqueId,
			postId,
			editorTextTransform: 'uppercase',
			savedContainsHeading: true,
			reloadHasInvalidBlock: false,
			viewports,
			link: frontend.link,
			sideEffect: 'Global Typography sets Heading 2 to uppercase in the editor and on the published page',
		}
		summary.status = 'pass'
	} catch ( error ) {
		summary.error = error instanceof Error ? error.message : String( error )
		await page.screenshot( { path: path.join( dir, 'failure.png' ) } ).catch( () => undefined )
		throw error
	} finally {
		writeSummary( dir, summary )
		await page.goto( '/wp-admin/post-new.php' ).catch( () => undefined )
		await resetHeading2( page ).catch( () => undefined )
		if ( postId ) {
			await requestUtils.deletePost( postId ).catch( () => undefined )
		}
	}
} )
