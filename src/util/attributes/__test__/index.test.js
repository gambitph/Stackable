/**
 * Internal dependencies
 */
import {
	createAllCombinationAttributes,
	createResponsiveAttributes,
	coerceLegacyNumericStringAttributes,
	expandAttributes,
	getAttrName,
	getAttributeName,
} from '../'

/**
 * External dependencies
 */
import { camelCase, upperFirst } from 'lodash'

/**
 * WordPress dependencies
 */
import { sprintf } from '@wordpress/i18n'

describe( 'getAttrName', () => {
	// The same as getAttrName without remembering names.
	const uncached = ( template = '%s', param1 = '', param2 = '' ) => camelCase( sprintf( template, upperFirst( param1 ), upperFirst( param2 ) ) )

	const cases = [
		[],
		[ 'fontSize' ],
		[ '%sFontSize' ],
		[ '%sFontSize', 'tablet' ],
		[ '%sFontSize', 'Mobile' ],
		[ 'title%s', 'hover' ],
		[ '%s%sColor', 'icon', 'parentHover' ],
		[ 'block-%s_margin', 'top' ],
		[ '%sColor%s', '', 'hover' ],
		[ '%sColor%s', 'hover', '' ],
		[ 'Camel%sCase', 'Foo' ],
		[ '%s', 'ALLCAPS' ],
		[ '%s', 'with space' ],
		[ '%sWidth', null ],
		[ '%sWidth', 'Null' ],
		[ '%sWidth', 2 ],
		[ '%sWidth', '2' ],
		[ '%sWidth', undefined, 'tablet' ],
	]

	test.each( cases )( 'gives the same name as before for %p %p %p', ( ...args ) => {
		const expected = uncached( ...args )
		expect( getAttrName( ...args ) ).toBe( expected )
		// Again, now from the remembered names.
		expect( getAttrName( ...args ) ).toBe( expected )
	} )

	test( 'gives the right names after many different names', () => {
		for ( let i = 0; i < 10050; i++ ) {
			expect( getAttrName( '%sName', `param${ i }` ) ).toBe( `param${ i }Name` )
		}
		expect( getAttrName( '%sFontSize', 'tablet' ) ).toBe( 'tabletFontSize' )
		expect( getAttrName( '%sName', 'param5' ) ).toBe( 'param5Name' )
	} )
} )

describe( 'createAllCombinationAttributes', () => {
	test( 'should work with 1 array', () => {
		const attrs = createAllCombinationAttributes( 'Camel%sCase', { a: 'b' }, [ 'Foo', 'Bar' ] )
		expect( typeof attrs ).toBe( 'object' )
		expect( Object.keys( attrs ).length ).toBe( 2 )
		expect( Object.keys( attrs ) ).toContain( 'camelFooCase' )
		expect( Object.keys( attrs ) ).toContain( 'camelBarCase' )
		expect( Object.keys( attrs.camelFooCase ).length ).toBe( 1 )
		expect( Object.keys( attrs.camelFooCase )[ 0 ] ).toBe( 'a' )
		expect( attrs.camelFooCase.a ).toBe( 'b' )
		expect( Object.keys( attrs.camelBarCase ).length ).toBe( 1 )
		expect( Object.keys( attrs.camelBarCase )[ 0 ] ).toBe( 'a' )
		expect( attrs.camelBarCase.a ).toBe( 'b' )
	} )

	test( 'should work with 2 arrays', () => {
		const attrs = createAllCombinationAttributes( 'Camel%sCase%s', { a: 'b' }, [ 'Foo', 'Bar' ], [ 'Stack', 'Able' ] )
		expect( typeof attrs ).toBe( 'object' )
		expect( Object.keys( attrs ).length ).toBe( 4 )
		expect( Object.keys( attrs ) ).toContain( 'camelBarCaseStack' )
		expect( Object.keys( attrs ) ).toContain( 'camelBarCaseAble' )
		expect( Object.keys( attrs ) ).toContain( 'camelFooCaseStack' )
		expect( Object.keys( attrs ) ).toContain( 'camelFooCaseAble' )
		expect( Object.keys( attrs.camelBarCaseStack ).length ).toBe( 1 )
		expect( Object.keys( attrs.camelBarCaseAble ).length ).toBe( 1 )
		expect( Object.keys( attrs.camelFooCaseStack ).length ).toBe( 1 )
		expect( Object.keys( attrs.camelFooCaseAble ).length ).toBe( 1 )
		expect( Object.keys( attrs.camelBarCaseStack )[ 0 ] ).toBe( 'a' )
		expect( Object.keys( attrs.camelBarCaseAble )[ 0 ] ).toBe( 'a' )
		expect( Object.keys( attrs.camelFooCaseStack )[ 0 ] ).toBe( 'a' )
		expect( Object.keys( attrs.camelFooCaseAble )[ 0 ] ).toBe( 'a' )
		expect( attrs.camelBarCaseStack.a ).toBe( 'b' )
		expect( attrs.camelBarCaseAble.a ).toBe( 'b' )
		expect( attrs.camelFooCaseStack.a ).toBe( 'b' )
		expect( attrs.camelFooCaseAble.a ).toBe( 'b' )
	} )
} )

describe( 'createResponsiveAttributes', () => {
	test( 'should add desktop, tablet, and mobile names', () => {
		const attrs = createResponsiveAttributes( '%sMargin', { type: 'number' } )
		expect( Object.keys( attrs ) ).toEqual( [ 'margin', 'tabletMargin', 'mobileMargin' ] )
		expect( attrs.margin ).toEqual( { type: 'number' } )
		expect( attrs.tabletMargin ).toEqual( { type: 'number' } )
		expect( attrs.mobileMargin ).toEqual( { type: 'number' } )
	} )
} )

describe( 'coerceLegacyNumericStringAttributes', () => {
	const blockType = {
		name: 'stackable/hero',
		attributes: {
			containerHeight: { type: 'string', default: 500 },
		},
		deprecated: [
			{
				attributes: {
					containerHeight: { type: 'number', default: 500 },
				},
			},
		],
	}

	test( 'should preserve a legacy numeric value as a string', () => {
		expect( coerceLegacyNumericStringAttributes(
			{ containerHeight: 500 },
			blockType,
			'',
			{ containerHeight: 50 }
		) ).toEqual( { containerHeight: '50' } )
	} )

	test( 'should not restore numbers without a matching numeric deprecation', () => {
		expect( coerceLegacyNumericStringAttributes(
			{ blockBackgroundMediaId: '' },
			{
				...blockType,
				attributes: {
					blockBackgroundMediaId: { type: 'string', default: '' },
				},
			},
			'',
			{ blockBackgroundMediaId: 123 }
		) ).toEqual( { blockBackgroundMediaId: '' } )
	} )
} )

describe( 'getAttributeName', () => {
	test( 'should leave desktop normal names unchanged', () => {
		expect( getAttributeName( 'fontSize' ) ).toBe( 'fontSize' )
		expect( getAttributeName( 'fontSize', 'desktop', 'normal' ) ).toBe( 'fontSize' )
		expect( getAttributeName( 'fontSize', 'Desktop', 'normal' ) ).toBe( 'fontSize' )
	} )

	test( 'should append tablet and mobile', () => {
		expect( getAttributeName( 'fontSize', 'tablet' ) ).toBe( 'fontSizeTablet' )
		expect( getAttributeName( 'fontSize', 'mobile' ) ).toBe( 'fontSizeMobile' )
	} )

	test( 'should append hover states', () => {
		expect( getAttributeName( 'fontSize', 'desktop', 'hover' ) ).toBe( 'fontSizeHover' )
		expect( getAttributeName( 'fontSize', 'tablet', 'hover' ) ).toBe( 'fontSizeTabletHover' )
		expect( getAttributeName( 'fontSize', 'mobile', 'collapsed' ) ).toBe( 'fontSizeMobileCollapsed' )
		expect( getAttributeName( 'fontSize', 'desktop', 'parent-hover' ) ).toBe( 'fontSizeParentHover' )
	} )
} )

describe( 'expandAttributes', () => {
	// A small attribute list that uses every stk* option.
	const getAttributes = () => ( {
		title: { type: 'string', default: 'Hi' },
		gap: {
			type: 'number', default: 10, stkUnits: 'em', stkResponsive: true, stkHover: true,
		},
		items: {
			type: 'array', default: [ { a: 1 } ], stkResponsive: true,
		},
	} )

	test( 'should add the unit, tablet, mobile and hover attributes in order', () => {
		const attrs = expandAttributes( getAttributes() )
		expect( Object.keys( attrs ) ).toEqual( [
			// Attributes that were already there keep their place.
			'title',
			'gap',
			'items',
			// New attributes are added at the end.
			'gapHover',
			'gapParentHover',
			'gapCollapsed',
			'gapTablet',
			'gapTabletHover',
			'gapTabletParentHover',
			'gapTabletCollapsed',
			'gapMobile',
			'gapMobileHover',
			'gapMobileParentHover',
			'gapMobileCollapsed',
			'gapUnit',
			'gapUnitHover',
			'gapUnitParentHover',
			'gapUnitCollapsed',
			'gapUnitTablet',
			'gapUnitTabletHover',
			'gapUnitTabletParentHover',
			'gapUnitTabletCollapsed',
			'gapUnitMobile',
			'gapUnitMobileHover',
			'gapUnitMobileParentHover',
			'gapUnitMobileCollapsed',
			'itemsTablet',
			'itemsMobile',
		] )
	} )

	test( 'should remove the stk* options and set the right defaults', () => {
		const attrs = expandAttributes( getAttributes() )
		expect( attrs.gap ).toEqual( { type: 'number', default: 10 } )
		expect( attrs.gapTabletHover ).toEqual( { type: 'number', default: '' } )
		expect( attrs.gapUnit ).toEqual( { type: 'string', default: 'em' } )
		expect( attrs.gapUnitMobileCollapsed ).toEqual( { type: 'string', default: 'em' } )
		expect( attrs.items ).toEqual( { type: 'array', default: [ { a: 1 } ] } )
		expect( attrs.itemsMobile ).toEqual( { type: 'array', default: '' } )
	} )

	test( 'should give every new attribute its own definition object', () => {
		const attrs = expandAttributes( getAttributes() )
		attrs.gapTablet.default = 5
		expect( attrs.gapMobile.default ).toBe( '' )
	} )
} )
