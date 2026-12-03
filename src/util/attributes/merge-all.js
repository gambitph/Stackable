/**
 * Gives the same result as `deepmerge.all( objects )`, but faster.
 *
 * `deepmerge.all` merges two objects at a time, and copies the whole merged
 * result again for every object in the list. With many attribute objects per
 * block that adds up when the editor loads. This copies each object only once
 * into a single result.
 *
 * Like deepmerge: objects are merged deeply, arrays are joined, everything is
 * copied (the given objects are never changed).
 *
 * @param {Array} objects Objects to merge, later objects win
 *
 * @return {Object} The merged object
 */
export const mergeAll = objects => objects.reduce( ( result, object ) => mergeInto( result, object ), {} )

// Same as deepmerge's check: plain objects and arrays can be merged.
const isMergeable = value => {
	if ( ! value || typeof value !== 'object' ) {
		return false
	}
	const type = Object.prototype.toString.call( value )
	return type !== '[object RegExp]' && type !== '[object Date]' && value.$$typeof !== Symbol.for( 'react.element' )
}

/**
 * Deep copy of a value: plain objects and arrays are copied, everything else is
 * kept as is.
 *
 * @param {*} value The value to copy
 *
 * @return {*} The copy
 */
export const clone = value => {
	if ( ! isMergeable( value ) ) {
		return value
	}
	if ( Array.isArray( value ) ) {
		return value.map( clone )
	}
	return mergeInto( {}, value )
}

// Assigns a value without invoking Object.prototype's __proto__ setter.
const assign = ( target, key, value ) => {
	if ( key === '__proto__' ) {
		Object.defineProperty( target, key, {
			configurable: true,
			enumerable: true,
			value,
			writable: true,
		} )
	} else {
		target[ key ] = value
	}
}

// Merges source into target. Only use on a target this file created.
const mergeInto = ( target, source ) => {
	Object.keys( source ).forEach( key => {
		const value = source[ key ]
		const current = Object.prototype.hasOwnProperty.call( target, key ) ? target[ key ] : undefined

		if ( ! isMergeable( value ) || ! current || ! isMergeable( current ) || Array.isArray( value ) !== Array.isArray( current ) ) {
			assign( target, key, clone( value ) )
		} else if ( Array.isArray( value ) ) {
			assign( target, key, current.concat( value.map( clone ) ) )
		} else {
			mergeInto( current, value )
		}
	} )
	return target
}
