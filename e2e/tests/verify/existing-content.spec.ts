import fs from 'fs'
import path from 'path'
import {
	expect,
	test,
} from 'e2e/test-utils'
import {
	forEachViewport,
	openPostInEditor,
} from './support'

const FIXTURE = fs.readFileSync(
	path.join( __dirname, '../../config/post-content.txt' ),
	'utf8'
)
const HEADING_ID = '7e0e886'
const HEADING_TEXT = 'Powerful but Lightweight Custom Blocks'

test( 'Saved Stackable content opens without an invalid block', async ( {
	page,
	admin,
	editor,
	requestUtils,
	stackable,
} ) => {
	let postId: number | null = null

	try {
		const post = await requestUtils.createPost( {
			title: 'Verify Existing Content',
			status: 'publish',
			content: FIXTURE,
		} )
		postId = post.id

		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		expect( raw ).toContain( 'font-size:40px' )
		expect( raw ).toContain( 'font-size:34px' )

		// The rendered heading drops the fixture's style tag, so the theme's h1 size wins.
		// Color still comes from the saved has-white-color class.
		await page.goto( post.link )
		expect( await admin.getPageError() ).toBeNull()
		const text = page.locator( `[data-block-id="${ HEADING_ID }"] .stk-block-heading__text` )
		await forEachViewport( page, async () => {
			await expect( text ).toBeVisible()
			await expect( text ).toHaveText( HEADING_TEXT )
			await expect( text ).toHaveCSS( 'color', 'rgb(255, 255, 255)' )
		} )

		await openPostInEditor( page, editor, stackable, String( postId ) )

		const heading = editor.canvas.locator( '[data-type="stackable/heading"]' ).first()
		const attributes = await editor.getBlockAttributes( await heading.getAttribute( 'data-block' ) )
		expect( attributes?.uniqueId ).toBe( HEADING_ID )
		expect( attributes?.text || '' ).toContain( HEADING_TEXT )
	} finally {
		if ( postId ) {
			await requestUtils.deletePost( String( postId ) )
		}
	}
} )
