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
 * Block names Gutenberg currently marks invalid.
 * The recovery warning is absent until those blocks paint, so a count of zero
 * on an empty canvas passes even when the post has invalid blocks.
 *
 * @param page
 */
export const expectNoInvalidBlocks = async ( page: Page ) => {
	const invalid = await page.evaluate( () => {
		const all = blocks => blocks.flatMap( block => [ block, ...all( block.innerBlocks || [] ) ] )
		return all( window.wp.data.select( 'core/block-editor' ).getBlocks() )
			.filter( block => ! block.isValid )
			.map( block => block.name )
	} )
	expect( invalid ).toEqual( [] )
}

/**
 * Open a post the REST API already created.
 * domcontentloaded skips the full load event.
 * hasBlocks waits for the first Stackable block before the invalid-block check.
 *
 * @param page
 * @param editor
 * @param stackable
 * @param postId
 * @param hasBlocks
 */
export const openPostInEditor = async ( page: Page, editor, stackable, postId: string, hasBlocks = true ) => {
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
	if ( hasBlocks ) {
		await expect( editor.canvas.locator( '[data-type^="stackable/"]' ).first() ).toBeVisible( { timeout: 60_000 } )
	}
	await assertNoBlockRecovery( editor )
	await expectNoInvalidBlocks( page )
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
	// Playground has one PHP worker. A REST write during autosave queues behind it and can fail.
	await page.waitForFunction( () => {
		const editor = window.wp.data.select( 'core/editor' )
		return ! editor.isSavingPost() && ! editor.isAutosavingPost()
	} )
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

export const backgroundColors = async ( page: Page, uniqueId: string ) => {
	return page.locator( `[data-block-id="${ uniqueId }"]` ).evaluate( root => {
		const nodes = [ root, ...root.querySelectorAll( '*' ) ]
		return nodes
			.map( el => getComputedStyle( el ).backgroundColor )
			.filter( color => color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent' )
	} )
}

/**
 * Set or clear Heading 2 text-transform without dropping the other tags in the option.
 * The stored value is an array. The editor and the frontend both use the first object.
 *
 * @param requestUtils
 * @param textTransform
 */
export const setHeading2TextTransform = async ( requestUtils, textTransform: string | null ) => {
	const settings = await requestUtils.rest( { path: '/wp/v2/settings' } )
	const current = settings?.stackable_global_typography
	if ( ! textTransform && ! current ) {
		return
	}

	const rows = Array.isArray( current )
		? current.map( row => ( { ...row } ) )
		: ( current ? [ { ...current } ] : [ {} ] )
	if ( rows.length === 0 ) {
		rows.push( {} )
	}

	const h2 = { ...( rows[ 0 ]?.h2 || {} ) }
	if ( textTransform ) {
		h2.textTransform = textTransform
	} else if ( ! h2.textTransform ) {
		return
	} else {
		delete h2.textTransform
	}

	const copy = { ...rows[ 0 ] }
	if ( Object.keys( h2 ).length === 0 ) {
		delete copy.h2
	} else {
		copy.h2 = h2
	}
	rows[ 0 ] = copy

	await requestUtils.rest( {
		method: 'POST',
		path: '/wp/v2/settings',
		data: {
			stackable_global_typography: Array.isArray( current ) || current == null ? rows : rows[ 0 ],
		},
	} )
}

/**
 * Drop a Heading 2 text-transform left by this test so later tests stay independent.
 *
 * @param requestUtils
 */
export const clearHeading2Transform = async requestUtils => {
	await setHeading2TextTransform( requestUtils, null )
}
