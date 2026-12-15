/**
 * External dependencies
 */
import { AdvancedRangeControl } from '~stackable/components'

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n'
import { i18n } from 'stackable'
import { getPropsWithDefaults } from '../../util/props'
import { convertFontSize } from './convert'

const FontSizeControl = incomingProps => {
	const props = getPropsWithDefaults( incomingProps, FONT_SIZE_CONTROL_DEFAULT_PROPS )
	const passedPlaceholder = props.placeholder

	return (
		<AdvancedRangeControl
			{ ...props }
			placeholder={ passedPlaceholder }
			onChangeUnit={ value => {
				// Change font-size so as not to surprise the user, but only when
				// the unit really changes between px and em/rem.
				const newValue = convertFontSize( props.value, props.unit, value )
				if ( newValue !== props.value ) {
					props.onChange( newValue )
				}

				props.onChangeUnit( value )
			} }
		/>
	)
}

const FONT_SIZE_CONTROL_DEFAULT_PROPS = {
	label: __( 'Font Size', i18n ),
	value: '',
	onChange: () => {},
	unit: 'px',
	onChangeUnit: () => {},
	min: [ 0, 0 ],
	max: [ 150, 7 ],
	step: [ 1, 0.05 ],
	units: [ 'px', 'em' ],
	placeholder: '',
}

export default FontSizeControl
