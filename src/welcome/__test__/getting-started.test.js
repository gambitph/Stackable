/**
 * External dependencies
 */
import { render } from '@testing-library/react'

/**
 * Internal dependencies
 */
import { GettingStarted, getNewPageUrl } from '../getting-started'

jest.mock( 'stackable', () => ( {
	adminUrl: 'https://example.com/wordpress/wp-admin/',
	guidedTourStates: [],
	i18n: 'stackable-ultimate-gutenberg-blocks',
	isPro: false,
} ) )

describe( 'GettingStarted', () => {
	it( 'keeps the WordPress subdirectory in guided tour URLs', () => {
		const { getByRole } = render( <GettingStarted /> )
		const tutorialLink = getByRole( 'button', {
			name: /Block Backgrounds & Containers/,
		} )

		expect( tutorialLink.href ).toBe(
			'https://example.com/wordpress/wp-admin/post-new.php?post_type=page&content=Welcome%20to%20Stackable&tour=block-backgrounds'
		)
	} )
} )

describe( 'getNewPageUrl', () => {
	const editorUrl = 'https://example.com/wordpress/wp-admin/post-new.php?post_type=page'

	it( 'adds a tour with sample content', () => {
		expect( getNewPageUrl( 'block-backgrounds', true ) ).toBe(
			`${ editorUrl }&content=Welcome%20to%20Stackable&tour=block-backgrounds`
		)
	} )

	it( 'adds a tour without sample content', () => {
		expect( getNewPageUrl( 'block-backgrounds', false ) ).toBe(
			`${ editorUrl }&tour=block-backgrounds`
		)
	} )

	it( 'adds sample content without a tour', () => {
		expect( getNewPageUrl( undefined, true ) ).toBe(
			`${ editorUrl }&content=Welcome%20to%20Stackable`
		)
	} )

	it( 'omits the tour and sample content', () => {
		expect( getNewPageUrl( undefined, false ) ).toBe( editorUrl )
	} )
} )
