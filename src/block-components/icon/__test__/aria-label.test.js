/**
 * Guards the Icon block's `ariaLabel` attribute: it must be read back from
 * the saved HTML for EVERY kind of icon (Font Awesome or custom SVG), or the
 * editor shows "This block contains unexpected or invalid content" on reload.
 */
import metadata from '../../../block/icon/block.json'
import schema from '../../../block/icon/schema'
import save from '../../../block/icon/save'
import {
	registerBlockType, unregisterBlockType, createBlock, serialize, parse,
} from '@wordpress/blocks'

// save() stamps the plugin version into the markup, so give the test the current one.
jest.mock( 'stackable', () => ( {
	...jest.requireActual( '../../../test/stackable-mock' ),
	version: jest.requireActual( '../../../../package.json' ).version,
} ) )

const BLOCK_NAME = 'stackable/icon'

// Example SVGs: a custom one (no `data-icon`) and a Font Awesome one (has `data-icon`).
const CUSTOM_SVG = '<svg class="ugb-custom-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>'
const FA_SVG = '<svg data-prefix="fa" data-icon="star" class="svg-inline--fa fa-star" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512"><path fill="currentColor" d="M0 0h10v10H0z"></path></svg>'

// Saves a block, then parses the saved HTML like the editor does on reload.
const roundTrip = attributes => {
	const html = serialize( createBlock( BLOCK_NAME, attributes ) )
	const [ block ] = parse( html )
	return {
		html,
		block,
	}
}

describe( 'stackable/icon aria label round trip', () => {
	beforeAll( () => {
		// Only the saved markup is tested, so register the block with its real
		// schema and save() but without the heavy editor UI.
		registerBlockType( BLOCK_NAME, {
			...metadata,
			category: 'widgets', // The custom Stackable category isn't registered in tests.
			attributes: schema,
			save,
			edit: () => null,
		} )
	} )

	afterAll( () => unregisterBlockType( BLOCK_NAME ) )

	it.each( [
		[ 'custom SVG', CUSTOM_SVG ],
		[ 'Font Awesome SVG', FA_SVG ],
	] )( 'keeps the aria label on a %s after reload', ( _name, icon ) => {
		const {
			html, block,
		} = roundTrip( {
			icon,
			ariaLabel: 'Open menu',
		} )

		expect( html ).toContain( 'aria-label="Open menu"' )
		expect( block.isValid ).toBe( true )
		expect( block.attributes.ariaLabel ).toBe( 'Open menu' )
	} )

	it.each( [
		[ 'custom SVG', CUSTOM_SVG ],
		[ 'Font Awesome SVG', FA_SVG ],
	] )( 'stays valid without a label on a %s (hidden from screen readers)', ( _name, icon ) => {
		const {
			html, block,
		} = roundTrip( { icon } )

		expect( html ).toContain( 'aria-hidden="true"' )
		expect( html ).not.toContain( 'aria-label' )
		expect( block.isValid ).toBe( true )
		expect( block.attributes.ariaLabel ).toBe( '' )
	} )

	it( 'does not confuse the label of the gradient helper SVG', () => {
		// A gradient helper <svg> comes first in the markup, the real icon after it.
		const {
			block,
		} = roundTrip( {
			icon: CUSTOM_SVG,
			iconColorType: 'gradient',
			iconColor1: '#f00',
			iconColor2: '#00f',
			ariaLabel: 'Gradient icon',
		} )

		expect( block.isValid ).toBe( true )
		expect( block.attributes.ariaLabel ).toBe( 'Gradient icon' )
	} )

	it( 'ignores an aria-label on a nested SVG inside an unlabeled custom icon', () => {
		// A custom icon can contain a nested <svg aria-label="...">. Only the root SVG's label belongs to the block.
		const nested = '<svg class="ugb-custom-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><svg aria-label="Detail"><path d="M0 0h24v24H0z"/></svg></svg>'
		const {
			html, block,
		} = roundTrip( { icon: nested } )

		expect( html ).toContain( 'aria-hidden="true"' )
		expect( block.isValid ).toBe( true )
		expect( block.attributes.ariaLabel ).toBe( '' )
	} )

	it( 'still validates markup saved by older versions with a custom SVG label', () => {
		// Real markup from before the fix: the label is in the HTML but not in the block comment.
		const legacy = '<!-- wp:stackable/icon {"uniqueId":"02a6c49","icon":"\\u003csvg class=\\u0022ugb-custom-icon\\u0022 xmlns=\\u0022http://www.w3.org/2000/svg\\u0022 viewBox=\\u00220 0 24 24\\u0022\\u003e\\u003cpath d=\\u0022M0 0h24v24H0z\\u0022/\\u003e\\u003c/svg\\u003e"} -->' +
			'<div class="wp-block-stackable-icon stk-block-icon stk-block stk-02a6c49" data-block-id="02a6c49"><span class="stk--svg-wrapper"><div class="stk--inner-svg"><svg style="height:0;width:0"><defs><linearGradient id="linear-gradient-02a6c49" x1="0" x2="100%" y1="0" y2="0"><stop offset="0%" style="stop-opacity:1;stop-color:var(--linear-gradient-02-a-6-c-49-color-1)"></stop><stop offset="100%" style="stop-opacity:1;stop-color:var(--linear-gradient-02-a-6-c-49-color-2)"></stop></linearGradient></defs></svg><svg class="ugb-custom-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-label="Open" role="img" width="32" height="32"><path d="M0 0h24v24H0z"/></svg></div></span></div>' +
			'<!-- /wp:stackable/icon -->'

		const [ block ] = parse( legacy )

		expect( block.isValid ).toBe( true )
		expect( block.attributes.ariaLabel ).toBe( 'Open' )
	} )
} )
