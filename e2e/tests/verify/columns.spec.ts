import fs from 'fs'
import path from 'path'
import {
	expect,
	test,
} from 'e2e/test-utils'
import {
	backgroundColors,
	forEachViewport,
	openPostInEditor,
	publishEditedPost,
} from './support'

const HEX = '#e11d48'
const RGB = 'rgb(225, 29, 72)'
const UNIQUE_ID = '361b14b'

const fixture = fs.readFileSync(
	path.join( __dirname, '../../config/post-content.txt' ),
	'utf8'
)
const columnsStart = fixture.indexOf( `<!-- wp:stackable/columns {"uniqueId":"${ UNIQUE_ID }"` )
if ( columnsStart < 0 ) {
	throw new Error( `post-content.txt is missing a stackable/columns block with uniqueId "${ UNIQUE_ID }".` )
}
const columnsEndMarker = '<!-- /wp:stackable/columns -->'
const COLUMNS = fixture.slice(
	columnsStart,
	fixture.indexOf( columnsEndMarker, columnsStart ) + columnsEndMarker.length
)

test( 'Columns background set in the inspector paints on the frontend', async ( {
	page,
	editor,
	requestUtils,
	stackable,
	admin,
} ) => {
	let postId: string | null = null

	try {
		const post = await requestUtils.createPost( {
			title: 'Verify Columns Background',
			status: 'draft',
			content: COLUMNS,
		} )
		postId = String( post.id )
		await openPostInEditor( page, editor, stackable, postId )

		await stackable.selectBlockByName( editor, 'stackable/columns' )
		await stackable.openInspectorTab( 'Style' )

		const panel = page.locator( '.ugb-block-background-panel' )
		await expect( panel ).toBeVisible()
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
		await colorControl.locator( '.block-editor-panel-color-gradient-settings__dropdown' ).click()
		await page.getByLabel( 'Hex color' ).fill( 'e11d48' )
		await page.getByLabel( 'Hex color' ).blur()
		await page.keyboard.press( 'Escape' )

		const columns = editor.canvas.locator( '[data-type="stackable/columns"]' ).first()
		const clientId = await columns.getAttribute( 'data-block' )
		await expect.poll( async () => {
			const attributes = await editor.getBlockAttributes( clientId )
			return {
				hasBackground: attributes?.hasBackground === true,
				blockBackgroundColor: attributes?.blockBackgroundColor || '',
			}
		} ).toEqual( {
			hasBackground: true,
			blockBackgroundColor: HEX,
		} )

		const raw = await publishEditedPost( page, requestUtils, admin, postId )
		expect( raw ).toContain( 'e11d48' )

		const block = page.locator( `[data-block-id="${ UNIQUE_ID }"]` )
		await forEachViewport( page, async () => {
			await expect( block ).toBeVisible()
			expect( await backgroundColors( page, UNIQUE_ID ) ).toContain( RGB )
		} )
	} finally {
		if ( postId ) {
			await requestUtils.deletePost( postId )
		}
	}
} )
