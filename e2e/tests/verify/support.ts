import type { Page } from '@playwright/test'
import {
	assertNoBlockRecovery,
	expect,
	waitForBlockEditor,
} from 'e2e/test-utils'

// Tablet styles start below 1024px. Mobile styles start below 768px.
export const FRONTEND_VIEWPORTS = {
	desktop: { width: 1280, height: 800 },
	tablet: { width: 800, height: 1024 },
	mobile: { width: 390, height: 844 },
} as const

export const forEachViewport = async ( page: Page, check: ( name: string ) => Promise<void> ) => {
	for ( const [ name, size ] of Object.entries( FRONTEND_VIEWPORTS ) ) {
		await page.setViewportSize( size )
		await check( name )
	}
}

/**
 * Saved text block copied from the existing-content fixture shape.
 *
 * @param uniqueId
 * @param text
 */
export const stackableTextBlock = ( uniqueId: string, text: string ) => {
	return `<!-- wp:stackable/text {"uniqueId":"${ uniqueId }"} -->
<div class="wp-block-stackable-text stk-block-text stk-block stk-${ uniqueId }" data-block-id="${ uniqueId }"><p class="stk-block-text__text">${ text }</p></div>
<!-- /wp:stackable/text -->`
}

/**
 * Open a post the REST API already created.
 * domcontentloaded skips the full load event. The editor is ready when the canvas exists.
 *
 * @param page
 * @param editor
 * @param stackable
 * @param postId
 */
export const openPostInEditor = async ( page: Page, editor, stackable, postId: string ) => {
	await page.setViewportSize( { width: 1440, height: 1000 } )
	await page.goto( `wp-admin/post.php?post=${ postId }&action=edit`, { waitUntil: 'domcontentloaded' } )
	await page.waitForFunction( () => window?.wp?.data?.dispatch )
	await page.evaluate( async () => {
		const preferences = window.wp.data.dispatch( 'core/preferences' )
		await preferences.set( 'core/edit-post', 'welcomeGuide', false )
		await preferences.set( 'core/edit-post', 'fullscreenMode', false )
	} )
	await stackable.dismissToursAndNotices()
	await waitForBlockEditor( editor )
	await assertNoBlockRecovery( editor )
}

/**
 * Write the editor's current blocks through the posts REST route and open the permalink.
 * Skips the Save draft notice, which waits on a snackbar.
 *
 * @param page
 * @param requestUtils
 * @param admin
 * @param postId
 */
export const publishEditedPost = async ( page: Page, requestUtils, admin, postId: string ) => {
	const content = await page.evaluate( () => window.wp.data.select( 'core/editor' ).getEditedPostContent() )
	const updated = await requestUtils.updatePost( postId, { content, status: 'publish' } )
	const stored = await requestUtils.rest( {
		path: `/wp/v2/posts/${ postId }`,
		params: { context: 'edit' },
	} )
	await page.goto( updated.link, { waitUntil: 'domcontentloaded' } )
	expect( await admin.getPageError() ).toBeNull()
	return stored.content?.raw || ''
}

/**
 * Insert a Stackable block from the inserter.
 * Text has no variations. pickDefaultLayout waits 10s when the picker never appears.
 *
 * @param page
 * @param editor
 * @param stackable
 * @param search
 * @param slug
 * @param layout
 */
export const insertStackableBlock = async (
	page: Page,
	editor,
	stackable,
	search: string,
	slug: string,
	layout = true
) => {
	const legacy = page.getByLabel( 'Toggle block inserter' )
	const current = page.getByRole( 'button', { name: 'Block Inserter', exact: true } )
	const button = await legacy.isVisible().catch( () => false ) ? legacy : current
	if ( await button.getAttribute( 'aria-pressed' ) !== 'true' ) {
		await button.click()
	}

	const searchbox = page.getByRole( 'searchbox', { name: 'Search' } )
	await expect( searchbox ).toBeVisible()
	await searchbox.fill( search )
	await page.locator( `.editor-block-list-item-stackable-${ slug }` ).click()
	// The inserter preview (block card plus description) stays open over the
	// canvas. Escape misses it once focus is in the canvas, and the layout click is intercepted.
	await closeInserter( page )
	if ( layout ) {
		await stackable.pickDefaultLayout( editor )
	}
}

const closeInserter = async ( page: Page ) => {
	const legacy = page.getByLabel( 'Toggle block inserter' )
	const current = page.getByRole( 'button', { name: 'Block Inserter', exact: true } )
	const button = await legacy.isVisible().catch( () => false ) ? legacy : current
	if ( await button.getAttribute( 'aria-pressed' ) === 'true' ) {
		await button.click()
	}
	const preview = page.locator( '.block-editor-inserter__preview-container' )
	const popover = page.locator( '.block-editor-inserter__popover' )
	if ( await preview.isVisible().catch( () => false ) || await popover.isVisible().catch( () => false ) ) {
		await page.keyboard.press( 'Escape' )
	}
	await expect( preview ).toBeHidden()
	await expect( popover ).toBeHidden()
}

export const backgroundColors = async ( page: Page, uniqueId: string ) => {
	return page.locator( `[data-block-id="${ uniqueId }"]` ).evaluate( root => {
		const nodes = [ root, ...root.querySelectorAll( '*' ) ]
		return nodes
			.map( el => getComputedStyle( el ).backgroundColor )
			.filter( color => color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent' )
	} )
}

/**
 * Drop a Heading 2 text-transform left by this test so later tests stay independent.
 * The inspector change itself still goes through the Design System control.
 *
 * @param requestUtils
 */
export const clearHeading2Transform = async requestUtils => {
	const settings = await requestUtils.rest( { path: '/wp/v2/settings' } )
	const current = settings?.stackable_global_typography
	if ( ! current ) {
		return
	}

	const rows = Array.isArray( current ) ? current : [ current ]
	let dirty = false
	const next = rows.map( row => {
		if ( ! row?.h2?.textTransform ) {
			return row
		}
		dirty = true
		const h2 = { ...row.h2 }
		delete h2.textTransform
		const copy = { ...row }
		if ( Object.keys( h2 ).length === 0 ) {
			delete copy.h2
		} else {
			copy.h2 = h2
		}
		return copy
	} )

	if ( ! dirty ) {
		return
	}

	await requestUtils.rest( {
		method: 'POST',
		path: '/wp/v2/settings',
		data: {
			stackable_global_typography: Array.isArray( current ) ? next : next[ 0 ],
		},
	} )
}
