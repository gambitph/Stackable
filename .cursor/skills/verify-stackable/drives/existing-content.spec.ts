import fs from 'fs'
import path from 'path'
import {
	test,
	expect,
	assertNoBlockRecovery,
	waitForBlockEditor,
} from '../../../../e2e/test-utils'
import { featureDir, writeSummary } from '../scripts/lib/evidence'
import { FRONTEND_VIEWPORTS, assertPageHasNoLicense } from './capture'

const FIXTURE = fs.readFileSync(
	path.join( __dirname, '../../../../e2e/config/post-content.txt' ),
	'utf8'
)
const HEADING_ID = '7e0e886'
const HEADING_TEXT = 'Powerful but Lightweight Custom Blocks'

test( 'Saved Stackable content from an older export opens without an invalid block', async ( {
	page,
	admin,
	editor,
	requestUtils,
	stackable,
} ) => {
	test.setTimeout( 180_000 )
	const dir = featureDir( 'existing-content' )
	const summary: {
		feature: string;
		edition: string;
		status: 'pass' | 'fail';
		error?: string;
		values: Record<string, unknown>;
	} = {
		feature: 'existing-content',
		edition: 'free',
		status: 'fail',
		values: {},
	}

	let postId: number | null = null

	try {
		const post = await requestUtils.createPost( {
			title: 'Verify Existing Content',
			status: 'publish',
			content: FIXTURE,
		} )
		postId = post.id
		expect( postId ).toBeTruthy()

		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		fs.writeFileSync( path.join( dir, 'post-content.html' ), raw )
		expect( raw ).toContain( 'wp:stackable/columns' )
		expect( raw ).toContain( HEADING_TEXT )

		await page.setViewportSize( { width: 1440, height: 1000 } )
		await admin.editPost( String( postId ) )
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )
		await expect( editor.canvas.locator( '[data-type^="stackable/"]' ).first() ).toBeVisible( { timeout: 60_000 } )
		await assertNoBlockRecovery( editor )

		await page.reload()
		await stackable.dismissToursAndNotices()
		await waitForBlockEditor( editor )
		await assertNoBlockRecovery( editor )

		const names = await editor.canvas.locator( '[data-type^="stackable/"]' ).evaluateAll( nodes =>
			nodes.map( node => node.getAttribute( 'data-type' ) ).filter( Boolean )
		)
		const heading = editor.canvas.locator( '[data-type="stackable/heading"]' ).first()
		const clientId = await heading.getAttribute( 'data-block' )
		const attributes = await editor.getBlockAttributes( clientId )

		await assertPageHasNoLicense( page )
		await page.screenshot( { path: path.join( dir, 'editor.png' ) } )
		fs.writeFileSync( path.join( dir, 'attributes.json' ), JSON.stringify( {
			uniqueId: attributes?.uniqueId,
			text: attributes?.text,
			stackableBlocks: names.length,
		}, null, 2 ) )

		await page.goto( post.link )
		expect( await admin.getPageError() ).toBeNull()
		await expect( page.locator( `[data-block-id="${ HEADING_ID }"]` ) ).toBeVisible()

		const viewports: Record<string, { text: string; color: string; fontSize: string }> = {}
		for ( const [ name, size ] of Object.entries( FRONTEND_VIEWPORTS ) ) {
			await page.setViewportSize( size )
			await assertPageHasNoLicense( page )
			await page.screenshot( { path: path.join( dir, `frontend-${ name }.png` ) } )
			viewports[ name ] = await page.locator( `[data-block-id="${ HEADING_ID }"] .stk-block-heading__text` ).evaluate( el => {
				const style = getComputedStyle( el )
				return {
					text: ( el.textContent || '' ).trim(),
					color: style.color,
					fontSize: style.fontSize,
				}
			} )
			expect( viewports[ name ].text ).toBe( HEADING_TEXT )
			expect( viewports[ name ].color ).toBe( 'rgb(255, 255, 255)' )
		}
		const px = value => Number.parseFloat( value )
		expect( Math.abs( px( viewports.tablet.fontSize ) - 40 ) ).toBeLessThan( 1 )
		expect( Math.abs( px( viewports.mobile.fontSize ) - 34 ) ).toBeLessThan( 1 )
		expect( px( viewports.mobile.fontSize ) ).toBeLessThan( px( viewports.tablet.fontSize ) )
		fs.writeFileSync( path.join( dir, 'computed-css.json' ), JSON.stringify( viewports, null, 2 ) )

		summary.values = {
			postId,
			uniqueId: HEADING_ID,
			stackableBlocks: names.length,
			reloadHasInvalidBlock: false,
			headingColor: 'rgb(255, 255, 255)',
			tabletFontSize: viewports.tablet.fontSize,
			mobileFontSize: viewports.mobile.fontSize,
			link: post.link,
			sideEffect: 'an older saved post opens with no invalid-block warning and keeps its heading color and responsive font sizes',
		}
		summary.status = 'pass'
	} catch ( error ) {
		summary.error = error instanceof Error ? error.message : String( error )
		await page.screenshot( { path: path.join( dir, 'failure.png' ) } ).catch( () => undefined )
		throw error
	} finally {
		writeSummary( dir, summary )
		if ( postId ) {
			await requestUtils.deletePost( String( postId ) ).catch( () => undefined )
		}
	}
} )
