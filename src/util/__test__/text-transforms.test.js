/**
 * WordPress dependencies
 */
import * as data from '@wordpress/data'

/**
 * Internal dependencies
 */
import { settings } from 'stackable'
import transforms from '../../block/text/transforms'

jest.mock( '@wordpress/blocks', () => {
	const actual = jest.requireActual( '@wordpress/blocks' )

	return {
		...actual,
		createBlock: jest.fn( ( name, attributes ) => ( {
			name,
			attributes,
		} ) ),
	}
} )

jest.mock( '../../block/icon-label/edit', () => ( {
	TEMPLATE: [],
} ) )

describe( 'Text block transforms', () => {
	const rawTransform = transforms.from.find( transform => transform.type === 'raw' )
	let previousDefaultBlockSetting

	beforeEach( () => {
		previousDefaultBlockSetting = settings.stackable_enable_text_default_block

		// eslint-disable-next-line camelcase
		settings.stackable_enable_text_default_block = true

		jest.spyOn( data, 'select' ).mockImplementation( storeName => {
			if ( storeName === 'core/block-editor' ) {
				return {
					canInsertBlockType: jest.fn().mockReturnValue( true ),
				}
			}

			return jest.requireActual( '@wordpress/data' ).select( storeName )
		} )
	} )

	afterEach( () => {
		// eslint-disable-next-line camelcase
		settings.stackable_enable_text_default_block = previousDefaultBlockSetting
		jest.restoreAllMocks()
	} )

	it( 'should preserve inline formatting when transforming pasted paragraphs', () => {
		const paragraph = document.createElement( 'p' )
		paragraph.innerHTML = '<strong>Bold</strong> and <em>italic</em>'

		expect( rawTransform.isMatch( paragraph ) ).toBe( true )

		const block = rawTransform.transform( paragraph )

		expect( block.name ).toBe( 'stackable/text' )
		expect( block.attributes.text ).toBe( '<strong>Bold</strong> and <em>italic</em>' )
	} )
} )
