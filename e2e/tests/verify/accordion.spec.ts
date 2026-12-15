import {
	expect,
	test,
} from 'e2e/test-utils'
import {
	forEachViewport,
	openPostInEditor,
} from './support'

const TITLE = 'Verify accordion title'
const PANEL = 'Verify accordion panel'

// Saved by the editor once. Seeding this skips the inserter and a second save.
const ACCORDION = `<!-- wp:stackable/accordion {"uniqueId":"accverify","className":"is-style-default"} -->
<details class="wp-block-stackable-accordion stk-block-accordion stk-inner-blocks stk-block-content stk-block stk-accverify is-style-default" data-block-id="accverify"><!-- wp:stackable/column {"uniqueId":"accsumry","hasContainer":true,"htmlTag":"summary","templateLock":"insert","className":"stk--container-small stk-block-accordion__heading"} -->
<summary class="wp-block-stackable-column stk-block-column stk-column stk-block stk-accsumry stk--container-small stk-block-accordion__heading" data-v="4" data-block-id="accsumry"><div class="stk-column-wrapper stk-block-column__content stk-container stk-accsumry-container stk-hover-parent"><div class="stk-block-content stk-inner-blocks stk-accsumry-inner-blocks"><!-- wp:stackable/icon-label {"uniqueId":"acclabel"} -->
<div class="wp-block-stackable-icon-label stk-block-icon-label stk-block stk-acclabel" data-block-id="acclabel"><div class="stk-row stk-inner-blocks stk-block-content"><!-- wp:stackable/heading {"uniqueId":"acctitle","hasP":true,"textTag":"h4"} -->
<div class="wp-block-stackable-heading stk-block-heading stk-block-heading--v2 stk-block stk-acctitle" data-block-id="acctitle"><h4 class="stk-block-heading__text">${ TITLE }</h4></div>
<!-- /wp:stackable/heading --></div></div>
<!-- /wp:stackable/icon-label --></div></div></summary>
<!-- /wp:stackable/column -->

<!-- wp:stackable/column {"uniqueId":"accpanel","className":"stk-block-accordion__content"} -->
<div class="wp-block-stackable-column stk-block-column stk-column stk-block stk-accpanel stk-block-accordion__content" data-v="4" data-block-id="accpanel"><div class="stk-column-wrapper stk-block-column__content stk-container stk-accpanel-container stk--no-background stk--no-padding"><div class="stk-block-content stk-inner-blocks stk-accpanel-inner-blocks"><!-- wp:stackable/text {"uniqueId":"accbody"} -->
<div class="wp-block-stackable-text stk-block-text stk-block stk-accbody" data-block-id="accbody"><p class="stk-block-text__text">${ PANEL }</p></div>
<!-- /wp:stackable/text --></div></div></div>
<!-- /wp:stackable/column --></details>
<!-- /wp:stackable/accordion -->`

test( 'Accordion panel stays closed until the title is clicked', async ( {
	page,
	editor,
	requestUtils,
	stackable,
	admin,
} ) => {
	let postId: string | null = null

	try {
		const post = await requestUtils.createPost( {
			title: 'Verify Accordion',
			status: 'publish',
			content: ACCORDION,
		} )
		postId = String( post.id )

		const stored = await requestUtils.rest( {
			path: `/wp/v2/posts/${ postId }`,
			params: { context: 'edit' },
		} )
		const raw = stored.content?.raw || ''
		expect( raw ).toContain( 'wp:stackable/accordion' )
		expect( raw ).toContain( TITLE )

		await page.goto( post.link, { waitUntil: 'domcontentloaded' } )
		expect( await admin.getPageError() ).toBeNull()

		const details = page.locator( 'details.stk-block-accordion' ).first()
		await forEachViewport( page, async () => {
			await expect( details ).toBeVisible()
			// A details element that is already open would pass if we closed it first.
			await expect.poll( async () => details.getAttribute( 'open' ) ).toBeNull()
			await expect( details.getByText( PANEL ) ).toBeHidden()
			await details.locator( 'summary' ).first().click()
			await expect( details ).toHaveAttribute( 'open', '' )
			await expect( details.getByText( PANEL ) ).toBeVisible()
			await details.locator( 'summary' ).first().click()
			await expect.poll( async () => details.getAttribute( 'open' ) ).toBeNull()
		} )

		await openPostInEditor( page, editor, stackable, postId )
		const accordion = editor.canvas.locator( '[data-type="stackable/accordion"]' ).first()
		const attributes = await editor.getBlockAttributes( await accordion.getAttribute( 'data-block' ) )
		expect( attributes?.uniqueId ).toBe( 'accverify' )
	} finally {
		if ( postId ) {
			await requestUtils.deletePost( postId )
		}
	}
} )
