import { expect } from '@wordpress/e2e-test-utils-playwright'
import type { Page } from '@playwright/test'
import type { ExtendedRequestUtils } from './requestUtils'

type AdminFixture = {
	getPageError: () => Promise<string | null>;
}

type EditorFixture = {
	page: Page;
	saveDraft: () => Promise<unknown>;
}

const readPostIdFromEditor = ( page: Page ) => {
	const postQuery = new URL( page.url() ).search
	return new URLSearchParams( postQuery ).get( 'post' )
}

/**
 * Publish the current editor draft via REST and open the frontend permalink.
 *
 * @param page
 * @param editor
 * @param requestUtils
 * @param admin
 */
export const publishAndVisitFrontend = async (
	page: Page,
	editor: EditorFixture,
	requestUtils: ExtendedRequestUtils,
	admin: AdminFixture
) => {
	await editor.saveDraft()
	const postId = readPostIdFromEditor( editor.page )
	expect( postId ).toBeTruthy()

	await requestUtils.updatePost( postId as string, { status: 'publish' } )
	const post = await requestUtils.rest( {
		path: `/wp/v2/posts/${ postId }`,
	} )

	await page.goto( post.link )

	const pageError = await admin.getPageError()
	expect( pageError ).toBeNull()

	return { postId, link: post.link as string }
}

export const getEditorPostId = readPostIdFromEditor

// Playwright regex names must match the whole accessible name. WordPress
// appends a hidden "(opens in a new tab)" suffix to new-tab links, so a regex
// for "Preview in new tab" never matches. String names match a substring.
// WP 7.2 / Gutenberg 24 also shortened the visible label to "Preview".
const previewMenuItem = ( page: Page ) => {
	const byName = ( role: 'menuitem' | 'link', name: string ) =>
		page.getByRole( role, { name } )

	return byName( 'menuitem', 'Preview in new tab' )
		.or( byName( 'menuitem', 'Preview (opens in a new tab)' ) )
		.or( byName( 'link', 'Preview in new tab' ) )
		.or( byName( 'link', 'Preview (opens in a new tab)' ) )
}

/**
 * Opens the post preview in a new tab from the editor View menu, the same way
 * a user does. That click also autosaves unpublished changes first.
 *
 * @param page
 */
export const openEditorPreview = async ( page: Page ) => {
	await page.getByRole( 'region', { name: 'Editor top bar' } ).getByRole( 'button', { name: 'View', exact: true } ).click()

	const [ preview ] = await Promise.all( [
		page.context().waitForEvent( 'page' ),
		previewMenuItem( page ).click(),
	] )
	await preview.waitForLoadState()
	return preview
}
