import type { Page } from '@playwright/test'

/**
 * Insert a Stackable block from the inserter.
 * Does not write block attributes.
 *
 * @param page
 * @param editor
 * @param stackable
 * @param search Inserter search text.
 * @param slug   Block slug after `stackable/`, used in the inserter item class.
 */
export const insertStackableBlock = async (
	page: Page,
	editor,
	stackable,
	search: string,
	slug: string
) => {
	const legacy = page.getByLabel( 'Toggle block inserter' )
	const current = page.getByRole( 'button', { name: 'Block Inserter', exact: true } )
	const button = await legacy.isVisible().catch( () => false ) ? legacy : current
	if ( await button.getAttribute( 'aria-pressed' ) !== 'true' ) {
		await button.click()
	}

	const searchbox = page.getByRole( 'searchbox', { name: 'Search' } )
	if ( await searchbox.isVisible().catch( () => false ) ) {
		await searchbox.fill( search )
	}

	await page.locator( `.editor-block-list-item-stackable-${ slug }` ).click()
	await page.keyboard.press( 'Escape' )
	await stackable.pickDefaultLayout( editor )
}
