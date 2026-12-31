import { Locator, Page } from '@playwright/test'
import { test, expect } from 'e2e/test-utils'

/**
 * Size-preset (mark) mode is the default for Global Spacing / Buttons range
 * controls. That mode hides the number field until Custom is toggled, and the
 * custom field is a text input, not a spinbutton.
 */
const fillRangeControl = async ( page: Page, label: string, value: string, root?: Locator ) => {
	const scope = root || page
	const control = scope.locator( '.stk-control' ).filter( {
		has: page.locator( '.stk-control-label', { hasText: label } ),
	} ).first()
	await expect( control ).toBeVisible()

	const numberInput = control.locator( 'input[type="text"], input[type="number"]' )
	if ( await numberInput.count() === 0 ) {
		await control.locator( '.stk-range-control__custom-button' ).click()
	}

	await expect( numberInput.first() ).toBeVisible()
	await numberInput.first().fill( value )
}

const sidebar = ( page: Page ) => page.locator( '.interface-interface-skeleton__sidebar' )
const styleGuide = ( page: Page ) => page.locator( '.ugb-style-guide-popover' )

const expandSidebarPanel = async ( page: Page, name: string ) => {
	const button = sidebar( page ).getByRole( 'button', { name, exact: true } )
	await expect( button ).toBeVisible()
	if ( await button.getAttribute( 'aria-expanded' ) !== 'true' ) {
		await button.click()
	}
}

const openStyleGuide = async ( page: Page ) => {
	await page.getByLabel( 'Stackable Design System' ).click()
	await page.getByRole( 'button', { name: 'Preview Design System' } ).click()

	const preview = styleGuide( page )
	await expect( preview ).toBeVisible()
	await expect( preview.getByRole( 'heading', { name: 'Design System Style Guide' } ) ).toBeVisible()
	await expect( preview.getByText( 'Loading style guide' ) ).toHaveCount( 0, { timeout: 20_000 } )
	await expect( preview.locator( '.ugb-style-guide' ) ).toBeVisible( { timeout: 20_000 } )
	return preview
}

const fillHexColor = async ( page: Page, hex: string ) => {
	const input = page.getByLabel( 'Hex color' )
	await expect( input ).toBeVisible()
	await input.fill( hex )
	await input.blur()
	// Dismiss the picker without using Escape, which can close the style guide.
	await styleGuide( page ).getByRole( 'heading', { name: 'Design System Style Guide' } ).click()
	await expect( page.getByLabel( 'Hex color' ) ).toHaveCount( 0 )
}

const computedStyle = async ( locator: Locator, property: string ) => {
	return locator.evaluate( ( el, prop ) => {
		return getComputedStyle( el )[ prop as 'color' ]
	}, property )
}

const fillHexInSidebar = async ( page: Page, hex: string, waitForStyleId?: string ) => {
	const input = page.getByLabel( 'Hex color' )
	await expect( input ).toBeVisible()
	await input.fill( hex )
	await input.blur()
	if ( waitForStyleId ) {
		await expect.poll( async () => canvasStyleCss( page, waitForStyleId ) ).toMatch( new RegExp( `#${ hex }`, 'i' ) )
	}
	await sidebar( page ).locator( '.interface-complementary-area-header' ).click()
	await expect( page.getByLabel( 'Hex color' ) ).toHaveCount( 0 )
}

const canvasStyleCss = async ( page: Page, id: string ) => {
	return page.evaluate( styleId => {
		const iframe = document.querySelector( 'iframe[name="editor-canvas"]' ) as HTMLIFrameElement | null
		const canvasDocument = iframe?.contentDocument || document
		return canvasDocument.getElementById( styleId )?.textContent || ''
	}, id )
}

const acceptConfirmDialogs = ( page: Page ) => {
	page.on( 'dialog', async dialog => await dialog.accept() )
}

// Spacing, buttons, colors, and schemes debounce REST saves by 300ms.
// Typography uses 500ms. Wait that out before restoring settings so a late
// save cannot overwrite cleanup.
const flushSettingsSaves = async ( page: Page ) => {
	await page.waitForTimeout( 600 )
}

const GLOBAL_STYLE_IDS = [
	'stk-global-typography-styles',
	'stk-global-color-styles',
	'stk-global-color-schemes-styles',
	'stk-global-spacing-and-borders-styles',
	'stk-global-buttons-and-icons-styles',
	'stk-global-preset-controls-styles',
	'stk-global-block-styles',
	'stk-theme-block-size',
]

test.describe( 'Global Settings', () => {
	let pid = null

	// Create Posts for testing
	test.beforeEach( async ( { editor, admin } ) => {
		await admin.createNewPost( { title: 'Global Settings Test' } )
		await editor.saveDraft()
		const postQuery = new URL( editor.page.url() ).search
		pid = new URLSearchParams( postQuery ).get( 'post' )
	} )

	test( 'Opening the Design System sidebar keeps the Global Typography on the canvas', async ( {
		page,
		editor,
		requestUtils,
	} ) => {
		// Give the site a Global Typography so there is something that could disappear.
		const typography = { h2: { textTransform: 'uppercase' } }
		const settingsPath = '/wp/v2/settings'
		const settingsBefore = await requestUtils.rest( { path: settingsPath } )
		await requestUtils.rest( {
			path: settingsPath,
			method: 'POST',
			data: { stackable_global_typography: [ typography ] },
		} )

		try {
			// Reload so the editor starts with the saved Global Typography.
			await page.reload()
			await editor.insertBlock( { name: 'stackable/heading', attributes: { text: 'Design System heading' } } )
			const heading = editor.canvas.locator( '[data-type="stackable/heading"] h2' ).first()
			await expect( heading ).toHaveCSS( 'text-transform', 'uppercase' )

			// Watch the Global Typography CSS in the editor canvas. When the Design
			// System sidebar mounts, it must not clear that CSS, not even for a moment.
			await page.evaluate( () => {
				const iframe = document.querySelector( 'iframe[name="editor-canvas"]' ) as HTMLIFrameElement | null
				const canvasDocument = iframe?.contentDocument || document
				const win = window as any
				win.__stkTypographyCssCleared = false
				canvasDocument.querySelectorAll( '#stk-global-typography-styles' ).forEach( tag => {
					new MutationObserver( () => {
						if ( tag.textContent?.trim() === '' ) {
							win.__stkTypographyCssCleared = true
						}
					} ).observe( tag, { childList: true, characterData: true, subtree: true } )
				} )
			} )

			await page.getByLabel( 'Stackable Design System' ).click()
			await expect( page.getByRole( 'button', { name: 'Global Typography' } ) ).toBeVisible()
			// Give the sidebar time to load its settings and update the canvas styles.
			await page.waitForTimeout( 1500 )

			expect( await page.evaluate( () => ( window as any ).__stkTypographyCssCleared ) ).toBe( false )
			await expect( heading ).toHaveCSS( 'text-transform', 'uppercase' )
		} finally {
			// Put the Global Typography back so other tests start from the same state.
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: { stackable_global_typography: settingsBefore.stackable_global_typography ?? [] },
			} )
		}
	} )

	// Delete created post
	test.afterEach( async ( { requestUtils } ) => {
		await requestUtils.deletePost( pid )
	} )

	test( 'When a color is added in the Global Colors, it should be present in the color picker', async ( {
		page,
		editor,
	} ) => {
		await page.getByLabel( 'Stackable Design System' ).click()
		await page.getByRole( 'button', { name: 'Global Color Palette' } ).click()

		// Add a new Global Color
		const panel = page.locator( '.ugb-global-settings-color-picker ' ).filter( { hasText: 'Global Colors' } )
		await panel.locator( 'button.ugb-global-settings-color-picker__add-button' ).click()

		const globalColors = panel.locator( '.ugb-global-settings-color-picker__color-indicators > div' )
		const count = ( await globalColors.evaluate( node => Array.from( node.childNodes ) ) ).length

		// Verify if a new color is added to the list
		const newColor = globalColors.getByRole( 'button', { name: `Custom Color ${ count } ` } )
		await expect( newColor ).toBeVisible()

		// Get the value of the new global color
		await newColor.click()
		const hexValue = await page.getByLabel( 'Hex color' ).inputValue()

		await page.getByLabel( 'Settings', { exact: true } ).click()
		await editor.insertBlock( {
			name: 'stackable/text',
			attributes: {
				text: 'test',
			},
		} )

		// Open the color picker
		await page.locator( '.stk-color-palette-control .stk-control-content > .components-dropdown > .components-button' ).first().click()

		// Verify the newly added global color is in the color picker
		await expect( page.getByRole( 'heading', { name: 'Global Colors' } ) ).toBeVisible()

		// For WP 6.7 and below, the label for colors has a prefix `Color: `
		// For WP 6.8 the prefix was removed.
		const regex = new RegExp( `^(?:Color:\\s*)?Custom Color ${ count }$` )

		await expect( page.getByLabel( regex ) ).toBeVisible()

		// Verify the color value
		await page.getByLabel( regex ).click()
		await expect( page.getByLabel( 'Hex color' ) ).toHaveValue( hexValue )

		// Click on the color picker button to close the popup
		await page.locator( '.stk-color-palette-control .stk-control-content > .components-dropdown > .components-button' ).first().click()

		// Delete added Global Color
		await page.getByLabel( 'Stackable Design System' ).click()

		page.on( 'dialog', async dialog => await dialog.accept() )
		const deleteRequest = page.waitForResponse( response => response.url().includes( 'wp/v2/settings' ) && response.request().method() === 'POST' )

		await globalColors.getByLabel( 'Delete' ).nth( count - 1 ).click()

		await deleteRequest
		const _count = ( await globalColors.evaluate( node => Array.from( node.childNodes ) ) ).length
		expect( _count ).toBeLessThan( count )
	} )

	test( 'Global Typography Styles should be applied when adding a heading', async ( {
																						  page,
																						  editor,
																					  } ) => {
		const waitForStackableSettings = () => page.waitForResponse( response =>
			response.url().includes( '/wp-json/stackable/v3/settings' ) &&
			response.request().method() === 'GET' &&
			response.ok()
		)

		const settingsLoaded = waitForStackableSettings()
		await page.getByLabel( 'Stackable Design System' ).click()
		await settingsLoaded
		await page.getByRole( 'button', { name: 'Global Typography' } ).click()

		// Set Global Typography Styles of Heading 2 to have a text-transform uppercase
		await page.locator( '.ugb-global-settings-typography-control' ).nth( 1 ).locator( '.components-base-control__field > .ugb-button-icon-control__wrapper > .components-button' ).click()
		const typographySaved = page.waitForResponse( response =>
			response.url().includes( '/wp-json/wp/v2/settings' ) &&
			response.request().method() === 'POST' &&
			response.ok()
		)
		await page.locator( '.stk-popover .components-base-control:nth-of-type(4)', { hasText: /Transform/ } ).getByRole( 'listbox' ).selectOption( 'uppercase' )
		await typographySaved
		await page.locator( '.ugb-global-settings-typography-control' ).nth( 1 ).locator( '.components-base-control__field > .ugb-button-icon-control__wrapper > .components-button' ).click()

		// Verify if the Heading 2 in Global Typography Styles has correct text-transform
		await expect( page.getByRole( 'heading', { name: 'Heading 2' } ) ).toHaveCSS( 'text-transform', 'uppercase' )

		// Open Block Settings
		await page.getByLabel( 'Settings', { exact: true } ).click()

		// Check if the added Stackable Heading Block has a text-transform uppercase
		await editor.insertBlock( {
			name: 'stackable/heading',
			attributes: {
				text: 'test',
			},
		} )

		await expect(
			editor.canvas.locator( '[data-type="stackable/heading"] > .stk-block-heading > h2[role="textbox"]' )
		).toHaveCSS( 'text-transform', 'uppercase' )

		// Reset Global Typography Styles
		const settingsReloaded = waitForStackableSettings()
		await page.getByLabel( 'Stackable Design System' ).click()
		await settingsReloaded
		await expandSidebarPanel( page, 'Global Typography' )

		const heading2Control = page.locator( '.ugb-global-settings-typography-control' ).nth( 1 )
		await expect( heading2Control ).toBeVisible()
		await heading2Control.scrollIntoViewIfNeeded()

		const resetButton = heading2Control.getByLabel( 'Reset' )
		await expect( resetButton ).toBeVisible()
		const resetRequest = page.waitForResponse( response =>
			response.url().includes( '/wp-json/wp/v2/settings' ) &&
			response.request().method() === 'POST' &&
			response.ok()
		)
		await resetButton.click()
		await resetRequest
		await expect( resetButton ).not.toBeVisible()
	} )

	// WordPress copies Global Typography into the editor iframe and does not
	// update that copy. After a reset the live tag is correct, but the leftover
	// copy used to keep the old heading size until reload (#3899).
	test( 'Heading size updates after Global Typography reset without a reload', async ( {
		page,
		editor,
		requestUtils,
	} ) => {
		const largeSize = '91'
		const settingsPath = '/wp/v2/settings'
		const settingsBefore = await requestUtils.rest( { path: settingsPath } )
		// Global Typography tablet styles clamp sizes above 50px. A 1280px
		// Playwright window leaves the canvas under 1024px, so assert on desktop.
		await page.setViewportSize( { width: 1920, height: 1080 } )

		try {
			// Seed before reload so WordPress copies 91px into the iframe at
			// load. Setting the size after load never updates that copy.
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: {
					stackable_global_typography: [ {
						h2: {
							fontSize: largeSize,
							fontSizeUnit: 'px',
						},
					} ],
				},
			} )
			await page.reload()

			await editor.insertBlock( {
				name: 'stackable/heading',
				attributes: { text: 'Reset size heading' },
			} )

			const heading = editor.canvas.locator( '[data-type="stackable/heading"] h2' ).first()
			await expect( heading ).toBeVisible()
			await expect.poll( async () => canvasStyleCss( page, 'stk-global-typography-styles' ) ).toContain( largeSize )
			await expect.poll( async () => {
				return heading.evaluate( el => getComputedStyle( el ).fontSize )
			} ).toBe( `${ largeSize }px` )

			// WordPress may copy the tags before React fills 91px. Leave a
			// leftover copy of the live CSS so reset would keep 91px without
			// the stale-copy removal.
			await page.evaluate( () => {
				const iframe = document.querySelector( 'iframe[name="editor-canvas"]' ) as HTMLIFrameElement | null
				const canvasDocument = iframe?.contentDocument || document
				const live = canvasDocument.getElementById( 'stk-global-typography-styles' )
				if ( ! live || ! canvasDocument.head ) {
					return
				}
				const copy = canvasDocument.createElement( 'style' )
				copy.id = 'stk-global-typography-styles'
				copy.textContent = live.textContent || ''
				canvasDocument.head.insertBefore( copy, live )
			} )

			const waitForStackableSettings = () => page.waitForResponse( response =>
				response.url().includes( '/wp-json/stackable/v3/settings' ) &&
				response.request().method() === 'GET' &&
				response.ok()
			)
			const settingsLoaded = waitForStackableSettings()
			await page.getByLabel( 'Stackable Design System' ).click()
			await settingsLoaded
			await expandSidebarPanel( page, 'Global Typography' )

			const heading2Control = page.locator( '.ugb-global-settings-typography-control' ).nth( 1 )
			await expect( heading2Control ).toBeVisible()
			await heading2Control.scrollIntoViewIfNeeded()

			const resetButton = heading2Control.getByLabel( 'Reset' )
			await expect( resetButton ).toBeVisible()
			const resetRequest = page.waitForResponse( response =>
				response.url().includes( '/wp-json/wp/v2/settings' ) &&
				response.request().method() === 'POST' &&
				response.ok()
			)
			await resetButton.click()
			await resetRequest

			await expect.poll( async () => {
				return heading.evaluate( el => getComputedStyle( el ).fontSize )
			} ).not.toBe( `${ largeSize }px` )
		} finally {
			await flushSettingsSaves( page )
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: { stackable_global_typography: settingsBefore.stackable_global_typography ?? [] },
			} )
		}
	} )

	test( 'Block margin updates after Global Spacing reset without a reload', async ( {
		page,
		editor,
		requestUtils,
	} ) => {
		acceptConfirmDialogs( page )
		const settingsPath = '/wp/v2/settings'
		const settingsBefore = await requestUtils.rest( { path: settingsPath } )

		try {
			await editor.insertBlock( {
				name: 'stackable/text',
				attributes: { text: 'spacing reset' },
			} )
			const textBlock = editor.canvas.locator( '[data-type="stackable/text"] .stk-block' ).first()
			await expect( textBlock ).toBeVisible()

			await page.getByLabel( 'Stackable Design System' ).click()
			await expandSidebarPanel( page, 'Global Spacing & Borders' )
			await fillRangeControl( page, 'Block Margin Bottom', '73' )
			await expect.poll( async () => {
				return textBlock.evaluate( el => getComputedStyle( el ).marginBottom )
			} ).toBe( '73px' )

			const resetAll = sidebar( page ).getByRole( 'button', { name: 'Reset All' } ).first()
			await expect( resetAll ).toBeEnabled()
			await resetAll.click()

			await expect.poll( async () => {
				return textBlock.evaluate( el => getComputedStyle( el ).marginBottom )
			} ).not.toBe( '73px' )
		} finally {
			await flushSettingsSaves( page )
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: { stackable_global_spacing_and_borders: settingsBefore.stackable_global_spacing_and_borders ?? {} },
			} )
		}
	} )

	test( 'Button height updates after Global Buttons reset without a reload', async ( {
		page,
		editor,
		requestUtils,
	} ) => {
		acceptConfirmDialogs( page )
		const settingsPath = '/wp/v2/settings'
		const settingsBefore = await requestUtils.rest( { path: settingsPath } )

		try {
			await editor.insertBlock( {
				name: 'stackable/button-group',
			} )
			const button = editor.canvas.locator( '[data-type="stackable/button"] .stk-button' ).first()
			await expect( button ).toBeVisible()

			await page.getByLabel( 'Stackable Design System' ).click()
			await expandSidebarPanel( page, 'Global Buttons & Icons' )
			await fillRangeControl( page, 'Min. Button Height', '61' )
			await expect.poll( async () => {
				return button.evaluate( el => getComputedStyle( el ).minHeight )
			} ).toBe( '61px' )

			const resetAll = sidebar( page ).getByRole( 'button', { name: 'Reset All' } ).last()
			await expect( resetAll ).toBeEnabled()
			await resetAll.click()

			await expect.poll( async () => {
				return button.evaluate( el => getComputedStyle( el ).minHeight )
			} ).not.toBe( '61px' )
		} finally {
			await flushSettingsSaves( page )
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: { stackable_global_buttons_and_icons: settingsBefore.stackable_global_buttons_and_icons ?? {} },
			} )
		}
	} )

	test( 'Heading color updates after Global Color Scheme reset without a reload', async ( {
		page,
		editor,
		requestUtils,
	} ) => {
		acceptConfirmDialogs( page )
		const settingsPath = '/wp/v2/settings'
		const settingsBefore = await requestUtils.rest( { path: settingsPath } )

		try {
			await editor.insertBlock( {
				name: 'stackable/heading',
				attributes: { text: 'Scheme heading' },
			} )
			const heading = editor.canvas.locator( '[data-type="stackable/heading"] h2' ).first()
			await expect( heading ).toBeVisible()

			await page.getByLabel( 'Stackable Design System' ).click()
			await expandSidebarPanel( page, 'Global Color Schemes' )
			await sidebar( page ).locator( '[data-item-key="scheme-default-1"]' ).click()
			await sidebar( page ).locator( '.stk-color-scheme__heading-color .stk-control-content > .components-dropdown > .components-button' ).click()
			await fillHexInSidebar( page, 'ff0000' )

			await expect.poll( async () => computedStyle( heading, 'color' ) ).toBe( 'rgb(255, 0, 0)' )

			const resetScheme = sidebar( page ).locator( '.stk-inspector-sub-header__reset' )
			await expect( resetScheme ).toBeVisible()
			await resetScheme.click()

			await expect.poll( async () => computedStyle( heading, 'color' ) ).not.toBe( 'rgb(255, 0, 0)' )
		} finally {
			await flushSettingsSaves( page )
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: {
					stackable_global_color_schemes: settingsBefore.stackable_global_color_schemes ?? [],
				},
			} )
		}
	} )

	test( 'Text color updates after a Global Color Palette change and delete without a reload', async ( {
		page,
		editor,
		requestUtils,
	} ) => {
		acceptConfirmDialogs( page )
		const settingsPath = '/wp/v2/settings'
		const settingsBefore = await requestUtils.rest( { path: settingsPath } )
		const slug = 'stk-global-color-3899'

		try {
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: {
					stackable_global_colors: [ [ {
						name: 'Custom Color 1',
						slug,
						color: '#ff0000',
						rgb: '255, 0, 0',
					} ] ],
				},
			} )
			await page.reload()

			await editor.insertBlock( {
				name: 'stackable/text',
				attributes: { text: 'palette text' },
			} )
			await page.locator( '.stk-color-palette-control .stk-control-content > .components-dropdown > .components-button' ).first().click()
			await expect( page.getByRole( 'heading', { name: 'Global Colors' } ) ).toBeVisible()
			await page.getByLabel( /^(?:Color:\s*)?Custom Color/ ).last().click()

			const text = editor.canvas.locator( '[data-type="stackable/text"] .stk-block-text__text' ).first()
			await expect.poll( async () => computedStyle( text, 'color' ) ).toBe( 'rgb(255, 0, 0)' )

			await page.getByLabel( 'Stackable Design System' ).click()
			await expandSidebarPanel( page, 'Global Color Palette' )
			const colorPanel = sidebar( page ).locator( '.ugb-global-settings-color-picker' ).filter( { hasText: 'Global Colors' } )
			await colorPanel.locator( '.block-editor-panel-color-gradient-settings__dropdown' ).last().click()
			await fillHexInSidebar( page, '00aa00', 'stk-global-color-styles' )

			await expect.poll( async () => computedStyle( text, 'color' ) ).toBe( 'rgb(0, 170, 0)' )

			await colorPanel.getByLabel( 'Delete' ).last().click()

			await expect.poll( async () => {
				return page.evaluate( colorSlug => {
					const iframe = document.querySelector( 'iframe[name="editor-canvas"]' ) as HTMLIFrameElement | null
					const canvasDocument = iframe?.contentDocument || document
					return getComputedStyle( canvasDocument.documentElement ).getPropertyValue( `--${ colorSlug }` ).trim()
				}, slug )
			} ).toBe( '' )
		} finally {
			await flushSettingsSaves( page )
			await requestUtils.rest( {
				path: settingsPath,
				method: 'POST',
				data: { stackable_global_colors: settingsBefore.stackable_global_colors ?? [] },
			} )
		}
	} )

	test( 'Stale copies of every global style tag are dropped from the canvas', async ( {
		page,
		editor,
	} ) => {
		await editor.insertBlock( {
			name: 'stackable/heading',
			attributes: { text: 'Style tag canvas' },
		} )
		await expect( editor.canvas.locator( '[data-type="stackable/heading"]' ) ).toBeVisible()

		await page.evaluate( ids => {
			const iframe = document.querySelector( 'iframe[name="editor-canvas"]' ) as HTMLIFrameElement | null
			const canvasDocument = iframe?.contentDocument || document
			ids.forEach( id => {
				const stale = canvasDocument.createElement( 'style' )
				stale.id = id
				stale.setAttribute( 'data-stk-global-style', id )
				stale.textContent = '/* stale-copy */'
				canvasDocument.head.appendChild( stale )
			} )
		}, GLOBAL_STYLE_IDS )

		await expect.poll( async () => {
			return page.evaluate( ids => {
				const iframe = document.querySelector( 'iframe[name="editor-canvas"]' ) as HTMLIFrameElement | null
				const canvasDocument = iframe?.contentDocument || document
				return ids.filter( id => {
					return Array.from( canvasDocument.querySelectorAll( `#${ id }` ) )
						.some( tag => tag.textContent?.includes( 'stale-copy' ) )
				} )
			}, GLOBAL_STYLE_IDS )
		} ).toEqual( [] )
	} )

	test( 'Global Spacing & Borders and Buttons & Icons panels apply on the canvas', async ( {
		page,
		editor,
	} ) => {
		await editor.insertBlock( {
			name: 'stackable/text',
			attributes: { text: 'spacing token' },
		} )
		await editor.insertBlock( {
			name: 'stackable/button-group',
		} )

		await page.getByLabel( 'Stackable Design System' ).click()
		await page.getByRole( 'button', { name: 'Global Spacing & Borders' } ).click()
		await expect( page.getByText( 'Block Margin Bottom' ) ).toBeVisible()
		await fillRangeControl( page, 'Block Margin Bottom', '40' )

		await page.getByRole( 'button', { name: 'Global Buttons & Icons' } ).click()
		await expect( page.getByText( 'Min. Button Height' ) ).toBeVisible()
		await fillRangeControl( page, 'Min. Button Height', '48' )

		const textBlock = editor.canvas.locator( '[data-type="stackable/text"] .stk-block' ).first()
		await expect.poll( async () => {
			return textBlock.evaluate( el => getComputedStyle( el ).marginBottom )
		} ).toBe( '40px' )

		const button = editor.canvas.locator( '[data-type="stackable/button"] .stk-button' ).first()
		await expect.poll( async () => {
			return button.evaluate( el => getComputedStyle( el ).minHeight )
		} ).toBe( '48px' )
	} )

	test( 'Preview Design System opens a style guide with current values and a website preview', async ( {
		page,
	} ) => {
		const preview = await openStyleGuide( page )

		await expect( preview.getByText( /live preview of your design system/i ) ).toBeVisible()
		await expect( preview.getByRole( 'button', { name: 'Export as Image' } ) ).toBeVisible()
		await expect( preview.getByRole( 'button', { name: 'Close', exact: true } ) ).toBeVisible()
		await expect( page.getByRole( 'button', { name: 'Close Preview' } ) ).toBeVisible()

		await expect( preview.getByRole( 'heading', { name: 'Colors', exact: true } ) ).toBeVisible()
		await expect( preview.getByRole( 'heading', { name: 'Color Schemes' } ) ).toBeVisible()
		await expect( preview.locator( '.ugb-style-guide__color-scheme' ).first() ).toBeVisible()
		await expect( preview.locator( '.ugb-style-guide__color-scheme__colors' ).first() ).toContainText( 'Background Color' )
		await expect( preview.locator( '.ugb-style-guide__color-scheme__colors' ).first() ).toContainText( 'Heading Color' )

		await expect( preview.getByRole( 'heading', { name: 'Typography' } ) ).toBeVisible()
		await expect( preview.locator( '.ugb-style-guide__typography-preview' ).first() ).toBeVisible()

		await expect( preview.getByRole( 'heading', { name: 'Web Elements' } ) ).toBeVisible()
		await expect( preview.getByRole( 'heading', { name: 'Buttons' } ) ).toBeVisible()
		await expect( preview.locator( '.ugb-style-guide__elements__buttons .stk-button' ).first() ).toBeVisible()

		await expect( preview.getByRole( 'heading', { name: 'Example Website Preview' } ) ).toBeVisible()
		await expect( preview.locator( '.ugb-style-guide__preview-mock-browser' ) ).toBeVisible()
		await expect( preview.getByRole( 'heading', { name: 'Professional Solutions for Businesses' } ) ).toBeVisible()
		await expect( preview.getByRole( 'heading', { name: 'Our Services' } ) ).toBeVisible()

		await page.getByRole( 'button', { name: 'Close Preview' } ).click()
		await expect( preview ).toHaveCount( 0 )
	} )

	test( 'Preview Design System updates live when design system values change', async ( {
		page,
	} ) => {
		test.setTimeout( 120_000 )
		page.on( 'dialog', async dialog => await dialog.accept() )

		const preview = await openStyleGuide( page )
		const inspector = sidebar( page )

		try {
			await expandSidebarPanel( page, 'Global Color Schemes' )
			await inspector.locator( '[data-item-key="scheme-default-1"]' ).click()
			await inspector.locator( '.stk-color-scheme__heading-color .stk-control-content > .components-dropdown > .components-button' ).click()
			await fillHexColor( page, 'ff0000' )

			const schemeHeading = preview.locator( '.ugb-style-guide__color-scheme__heading' ).first()
			await expect.poll( async () => computedStyle( schemeHeading, 'color' ) ).toBe( 'rgb(255, 0, 0)' )
			await expect( preview.locator( '.ugb-style-guide__color-scheme__colors' ).first() ).toContainText( /Heading Color:.*#ff0000/i )

			await inspector.locator( '.stk-inspector-sub-header .components-button' ).first().click()

			await expandSidebarPanel( page, 'Global Color Palette' )
			const colorPanel = inspector.locator( '.ugb-global-settings-color-picker' ).filter( { hasText: 'Global Colors' } )
			await colorPanel.locator( 'button.ugb-global-settings-color-picker__add-button' ).click()
			await fillHexColor( page, '22aa66' )

			const palette = preview.locator( '.ugb-style-guide__colors' )
			await expect( palette ).toBeVisible()
			await expect( palette ).toContainText( 'Custom Color' )
			await expect.poll( async () => {
				return computedStyle( palette.locator( '.ugb-style-guide__color-container' ).last(), 'backgroundColor' )
			} ).toBe( 'rgb(34, 170, 102)' )

			await expandSidebarPanel( page, 'Global Typography' )
			await inspector.getByText( 'DM Serif Display' ).click()
			await expect( preview.locator( '.ugb-style-guide__typography-headings .ugb-style-guide__typography-label' ).first() )
				.toContainText( 'DM Serif Display' )
			await expect.poll( async () => {
				return computedStyle(
					preview.locator( 'h1.ugb-style-guide__typography-preview[data-device="desktop"]' ).first(),
					'fontFamily'
				)
			} ).toMatch( /DM Serif Display/ )

			await expandSidebarPanel( page, 'Global Spacing & Borders' )
			await fillRangeControl( page, 'Block Margin Bottom', '56' )
			await expect.poll( async () => {
				return computedStyle(
					preview.locator( '.ugb-style-guide__preview .stk-block' ).first(),
					'marginBottom'
				)
			} ).toBe( '56px' )

			await expandSidebarPanel( page, 'Global Buttons & Icons' )
			await fillRangeControl( page, 'Min. Button Height', '64' )
			await expect.poll( async () => {
				return computedStyle(
					preview.locator( '.ugb-style-guide__elements__buttons .stk-button' ).first(),
					'minHeight'
				)
			} ).toBe( '64px' )
		} finally {
			try {
				const inspector = sidebar( page )

				if ( await inspector.locator( '.stk-inspector-sub-header' ).isVisible().catch( () => false ) ) {
					const resetScheme = inspector.locator( '.stk-inspector-sub-header__reset' )
					if ( await resetScheme.isVisible().catch( () => false ) ) {
						await resetScheme.click()
					}
					await inspector.locator( '.stk-inspector-sub-header .components-button' ).first().click()
				} else {
					await expandSidebarPanel( page, 'Global Color Schemes' )
					await inspector.locator( '[data-item-key="scheme-default-1"]' ).click()
					const resetScheme = inspector.locator( '.stk-inspector-sub-header__reset' )
					if ( await resetScheme.isVisible().catch( () => false ) ) {
						await resetScheme.click()
					}
					await inspector.locator( '.stk-inspector-sub-header .components-button' ).first().click()
				}

				await expandSidebarPanel( page, 'Global Color Palette' )
				const colorPanel = inspector.locator( '.ugb-global-settings-color-picker' ).filter( { hasText: 'Global Colors' } )
				const deleteButtons = colorPanel.getByLabel( 'Delete' )
				const deleteCount = await deleteButtons.count()
				for ( let i = 0; i < deleteCount; i++ ) {
					await colorPanel.getByLabel( 'Delete' ).last().click()
				}

				await expandSidebarPanel( page, 'Global Typography' )
				await inspector.getByText( 'Default Heading' ).click()

				await expandSidebarPanel( page, 'Global Spacing & Borders' )
				const spacingReset = inspector.getByRole( 'button', { name: 'Reset All' } ).first()
				if ( await spacingReset.isEnabled() ) {
					await spacingReset.click()
				}

				await expandSidebarPanel( page, 'Global Buttons & Icons' )
				const buttonsReset = inspector.getByRole( 'button', { name: 'Reset All' } ).last()
				if ( await buttonsReset.isEnabled() ) {
					await buttonsReset.click()
				}
			} catch {
				// Best-effort cleanup so a failed assertion is not hidden by reset errors.
			}
		}
	} )
} )
