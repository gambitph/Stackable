/**
 * External dependencies
 */
import { render } from '@testing-library/react'

/**
 * Internal dependencies
 */
import { GettingStarted } from '../getting-started'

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
