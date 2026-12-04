/**
 * Internal dependencies
 */
import { AttributeObject } from '../attribute-object'

describe( 'AttributeObject.getMerged', () => {
	test( 'puts content attributes first and keeps the rest in order', () => {
		const attrObject = new AttributeObject()
		attrObject.add( {
			attributes: {
				uniqueId: { type: 'string', default: '' },
				fontSize: { type: 'number', default: '' },
				text: {
					source: 'html', selector: 'p', role: 'content',
				},
				textTag: { type: 'string', default: 'p' },
			},
			versionAdded: '3.0.0',
			versionDeprecated: '',
		} )

		const attributes = attrObject.getMerged( '3.0.0' )
		expect( Object.keys( attributes ) ).toEqual( [ 'text', 'uniqueId', 'fontSize', 'textTag' ] )
		expect( attributes.text ).toEqual( {
			source: 'html', selector: 'p', role: 'content',
		} )
	} )
} )
