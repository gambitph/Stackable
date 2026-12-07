const isRelativeUnit = unit => unit === 'em' || unit === 'rem'

const pxToEm = ( value = '', baseValue = 21 ) => {
	if ( value === '' ) {
		return 1
	}

	return Math.round( ( parseFloat( value ) / parseFloat( baseValue ) ) * 10 ) / 10
}

const emToPx = ( value = '', baseValue = 21 ) => {
	if ( value === '' ) {
		return 21
	}

	return Math.round( parseFloat( value ) * baseValue )
}

/**
 * Gets the font size to show after the unit changes, so the user is not
 * surprised by a different size. The value is only converted when the unit
 * moves between px and em/rem. Choosing the unit that is already selected, or
 * switching between em and rem, keeps the value as it is.
 *
 * @param {string} value The current font size.
 * @param {string} fromUnit The unit before the change.
 * @param {string} toUnit The unit that was chosen.
 *
 * @return {string} The font size to use.
 */
export const convertFontSize = ( value, fromUnit, toUnit ) => {
	if ( value === '' || isNaN( Number( value ) ) ) {
		return value
	}

	if ( fromUnit === 'px' && isRelativeUnit( toUnit ) ) {
		return String( pxToEm( value ) )
	}

	if ( isRelativeUnit( fromUnit ) && toUnit === 'px' ) {
		return String( emToPx( value ) )
	}

	return value
}
