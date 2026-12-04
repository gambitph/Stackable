/**
 * Internal dependencies
 */
import { expandAttributes } from '.'
import { getAttrName } from '../attributes'
import { mergeAll } from './merge-all'

/**
 * External dependencies
 */
import compareVersions from 'compare-versions'
import { upperFirst } from 'lodash'

/**
 * Moves attributes with `role: 'content'` to the front of the list.
 *
 * On every edit, WordPress checks each block to see if it's a "content block"
 * by going through its attributes until it finds one with this role. Our
 * blocks have a lot of attributes, so putting the content attribute first
 * lets that check stop right away.
 *
 * The order changes nothing else. Our only content attribute is the
 * Typography `text`, which is read from the block's HTML, so it's never
 * written in the saved block comment.
 *
 * @param {Object} attributes Block attribute definitions
 *
 * @return {Object} The same definitions, content attributes first
 */
const putContentAttributesFirst = attributes => {
	const contentAttributes = {}
	Object.keys( attributes ).forEach( name => {
		if ( attributes[ name ].role === 'content' ) {
			contentAttributes[ name ] = attributes[ name ]
		}
	} )
	// Keys already in `contentAttributes` keep their (first) position.
	return { ...contentAttributes, ...attributes }
}

/**
 * Attribute object, this manages the generation of attributes per version.
 */
export class AttributeObject {
	constructor( attributes = [] ) {
		this.attributes = attributes
		this.defaultValues = []
	}

	// Add a attribute object.
	add( {
		attributes,
		versionAdded,
		versionDeprecated,
		attrNameTemplate = '%s', // If provided, the template name will be applied to all attribute definitions
	} ) {
		this.attributes.push( {
			attributeObject: this.applyAttrNameTemplate( attributes, attrNameTemplate ),
			versionAdded: versionAdded || '',
			versionDeprecated: versionDeprecated || false,
		} )
	}

	// You can specify default values for attributes for a specific version.
	addDefaultValues( {
		attributes,
		versionAdded,
		versionDeprecated,
		attrNameTemplate = '%s', // If provided, the template name will be applied to all attribute definitions
	} ) {
		this.defaultValues.push( {
			defaultValuesObject: this.applyAttrNameTemplate( attributes, attrNameTemplate ),
			versionAdded: versionAdded || '',
			versionDeprecated: versionDeprecated || false,
		} )
	}

	applyAttrNameTemplate( attributes, attrNameTemplate = '%s' ) {
		if ( attrNameTemplate === '%s' || ! attrNameTemplate ) {
			return attributes
		}

		return Object.keys( attributes ).reduce( ( newAttributes, key ) => {
			const attributeName = getAttrName( attrNameTemplate, upperFirst( key ) )
			newAttributes[ attributeName ] = { ...attributes[ key ] }
			return newAttributes
		}, {} )
	}

	getDefaultValues( version = '' ) {
		return this.defaultValues
			.filter( ( { versionAdded, versionDeprecated } ) => {
				// If no version was given, just get everything that's not yet deprecated.
				if ( ! version ) {
					return !! versionDeprecated
				}

				// If given, get attributes which...
				return compareVersions( version, versionAdded ) >= 0 && // Were introduced on the same version.
					( ! versionDeprecated || compareVersions( version, versionDeprecated ) === -1 ) // Are not yet deprecated.
			} )
			.map( ( { defaultValuesObject } ) => defaultValuesObject ) // Get the attributes only.
	}

	getAttributes( version = '' ) {
		return this.attributes
			.filter( ( { versionAdded, versionDeprecated } ) => {
				// If no version was given, just get everything that's not yet deprecated.
				if ( ! version ) {
					return !! versionDeprecated
				}

				// If given, get attributes which...
				return compareVersions( version, versionAdded ) >= 0 && // Were introduced on the same version.
					( ! versionDeprecated || compareVersions( version, versionDeprecated ) === -1 ) // Are not yet deprecated.
			} )
			.map( ( { attributeObject } ) => attributeObject ) // Get the attributes only.
	}

	getMerged( version = '' ) {
		const attributes = putContentAttributesFirst( expandAttributes(
			mergeAll( this.getAttributes( version ) )
		) )

		// Apply the default values if there are any.
		if ( this.defaultValues.length ) {
			const defaultValues = mergeAll( this.getDefaultValues( version ) )
			Object.keys( defaultValues ).forEach( attrName => {
				const defaultValue = defaultValues[ attrName ]
				if ( typeof attributes[ attrName ] !== 'undefined' ) {
					attributes[ attrName ].default = defaultValue
				}
			} )
		}

		return attributes
	}
}
