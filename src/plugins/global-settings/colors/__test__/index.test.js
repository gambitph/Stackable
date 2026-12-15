/**
 * WordPress dependencies
 */
import {
	addFilter, applyFilters, removeFilter,
} from '@wordpress/hooks'

/**
 * Internal dependencies
 */
import '../index'

const THEME_COLOR_GROUP = {
	name: 'Theme',
}

describe( 'global color palette filters', () => {
	it( 'uses the WordPress preset variable for a theme color', () => {
		const color = {
			name: 'Primary',
			slug: 'primary',
			color: '#123456',
		}

		expect( applyFilters( 'stackable.color-palette-control.change', color.color, color, THEME_COLOR_GROUP ) )
			.toBe( 'var(--wp--preset--color--primary, #123456)' )
	} )

	it( 'does not replace a value handled by a compatibility filter', () => {
		const color = {
			name: 'Palette 1',
			slug: 'theme-palette1',
			color: '#123456',
		}

		addFilter( 'stackable.color-palette-control.change', 'test/compatibility', () => {
			return 'var(--global-palette1, #123456)'
		} )

		expect( applyFilters( 'stackable.color-palette-control.change', color.color, color, THEME_COLOR_GROUP ) )
			.toBe( 'var(--global-palette1, #123456)' )

		removeFilter( 'stackable.color-palette-control.change', 'test/compatibility' )
	} )

	it( 'does not wrap an existing CSS variable', () => {
		const color = {
			name: 'Primary',
			slug: 'primary',
			color: 'var(--wp--preset--color--primary)',
		}

		expect( applyFilters( 'stackable.color-palette-control.change', color.color, color, THEME_COLOR_GROUP ) )
			.toBe( 'var(--wp--preset--color--primary)' )
	} )

	it( 'keeps Stackable Global Colors unchanged', () => {
		const color = {
			name: 'Global Color',
			slug: 'stk-global-color-1234',
			color: '#123456',
		}

		expect( applyFilters( 'stackable.color-palette-control.change', color.color, color, { name: 'Global Colors' } ) )
			.toBe( 'var(--stk-global-color-1234, #123456)' )
	} )

	it( 'leaves colors outside the theme palette unchanged', () => {
		const color = {
			name: 'Custom',
			slug: 'custom',
			color: '#123456',
		}

		expect( applyFilters( 'stackable.color-palette-control.change', color.color, color, { name: 'Custom' } ) )
			.toBe( '#123456' )
	} )
} )
