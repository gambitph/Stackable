import { getFontFamily, isWebFont } from '../font'

describe( 'isWebFont', () => {
	it( 'should recognize a single custom font as a web font', () => {
		expect( isWebFont( 'Roboto' ) ).toBe( true )
	} )

	it( 'should not recognize comma-separated font stacks as web fonts', () => {
		expect( isWebFont( 'Georgia, serif' ) ).toBe( false )
		expect( isWebFont( 'Open Sans, sans-serif' ) ).toBe( false )
	} )
} )

describe( 'getFontFamily', () => {
	it( 'should preserve single Google Font behavior', () => {
		expect( getFontFamily( 'Roboto' ) ).toBe( '"Roboto", Sans-serif' )
	} )

	it( 'should preserve comma-separated font stacks', () => {
		expect( getFontFamily( 'Georgia, serif' ) ).toBe( 'Georgia, serif' )
		expect( getFontFamily( 'Open Sans, sans-serif' ) ).toBe( '"Open Sans", sans-serif' )
	} )

	it( 'should preserve already quoted font families', () => {
		expect( getFontFamily( '"Times New Roman", serif' ) ).toBe( '"Times New Roman", serif' )
	} )

	it( 'should preserve commas inside quoted font names', () => {
		expect( getFontFamily( '"Acme, Inc Co", serif' ) ).toBe( '"Acme, Inc Co", serif' )
	} )

	it( 'should preserve escaped quotes and commas in font names', () => {
		expect( getFontFamily( '"Font \\"One, Two\\"", serif' ) ).toBe( '"Font \\"One, Two\\"", serif' )
		expect( getFontFamily( 'Font\\, Name, serif' ) ).toBe( '"Font\\, Name", serif' )
	} )
} )
