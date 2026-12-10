/**
 * A popup of a color palette.
 */

import { AdvancedToolbarControl } from '..'
import { i18n } from 'stackable'
import { extractColor } from '~stackable/util'
import { getPropsWithDefaults } from '../../util/props'

/**
 * WordPress dependencies
 */
import { __, _x } from '@wordpress/i18n'
import { getColorObjectByColorValue } from '@wordpress/block-editor'
import { applyFilters } from '@wordpress/hooks'
import {
	ColorPalette,
	ColorPicker,
	GradientPicker,
} from '@wordpress/components'
import { memo, useState } from '@wordpress/element'

const COLOR_TYPE_CONTROLS = [
	{
		value: '',
		title: __( 'Single', i18n ),
	},
	{
		value: 'gradient',
		title: __( 'Gradient', i18n ),
	},
]

export const ColorPalettePopup = memo( incomingProps => {
	const props = getPropsWithDefaults( incomingProps, COLOR_PALETTE_POPUP_DEFAULT_PROPS )
	const {
		onChange,
		preOnChange,
		value,
		colors,
		gradients,
		isGradient,
	} = props

	const extractedValue = extractColor( value )

	const [ tab, setTab ] = useState( value.startsWith( 'linear-' ) || value.startsWith( 'radial-' ) ? 'gradient' : '' )
	const allColors = colors.reduce( ( colors, group ) => {
		return [
			...colors,
			...( group.colors || group.gradients ),
		]
	}, [] )

	let colorLabel,
		colorName = value
	allColors.some( color => {
		if ( color.color === value || color.gradient === value ) {
			colorName = color.name
			colorLabel = color.name
			return true
		}
		return false
	} )

	colorLabel = colorName || ( value === 'transparent' ? 'Transparent' : value )

	return (
		<>
			{ props.hasGradientPicker && <AdvancedToolbarControl
				className="stk-color-palette-popup-control__tabs"
				controls={ COLOR_TYPE_CONTROLS }
				fullwidth={ false }
				allowReset={ false }
				value={ tab }
				onChange={ tab => setTab( tab ) }
				disabled={ props.enableGradient ? [] : [ 'gradient' ] }
			/> }
			{ ( props.hasGradientPicker ? tab : isGradient ) &&
				<GradientPicker
					onChange={ newValue => {
						onChange( preOnChange( newValue, value ) )
					} }
					value={ value.startsWith( 'linear-' ) || value.startsWith( 'radial-' ) ? value : null } // null prevents an error in Spectra
					gradients={ props.hasGradientPicker ? gradients : colors }
					clearable={ false }
					__experimentalHasMultipleOrigins={ true }
				/>
			}
			{ ( props.hasGradientPicker ? ! tab : ! isGradient ) &&
				<ColorPicker
					onChange={ newValue => {
						onChange( preOnChange( newValue, value ) )
					} }
					color={ extractedValue }
					enableAlpha={ true }
				/>
			}
			{ ( props.hasGradientPicker ? ! tab : ! isGradient ) && // Gradient already has it's own palette list of gradients. No need for this.
				<ColorPalette
					value={ value }
					onChange={ newValue => {
						const colorObject = getColorObjectByColorValue( allColors, newValue )
						// Keep the group because identical color values can exist in different palette origins.
						const colorGroup = colors.find( group => group.colors?.includes( colorObject ) )
						// The group lets filters target theme presets without changing default or custom colors.
						onChange( preOnChange( applyFilters( 'stackable.color-palette-control.change', newValue, colorObject, colorGroup ), value ) )
					} }
					disableCustomColors={ true }
					label={ colorLabel }
					clearable={ false }
					colors={ colors }
					__experimentalHasMultipleOrigins={ true }
				/>
			}
		</>
	)
} )

const NOOP = () => {}
const PASSTHRU = v => v

const COLOR_PALETTE_POPUP_DEFAULT_PROPS = {
	value: '',
	onChange: NOOP,
	preOnChange: PASSTHRU,

	colors: [],
	gradients: [],

	isGradient: false,
	hasGradientPicker: false,
	enableGradient: false,
}
