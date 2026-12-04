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
import {
	memo, useEffect, useRef, useState,
} from '@wordpress/element'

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

	// The color picker keeps its own copy of the color while dragging. If we
	// passed the block attribute straight in, a fast drag could hand the picker
	// an older color that is still on its way through the block store, and the
	// picker would keep jumping between that older color and the newer one.
	const [ pickerColor, setPickerColor ] = useState( extractedValue )
	// The colors the picker sent out that the block store hasn't sent back yet.
	const pendingColorsRef = useRef( [] )

	useEffect( () => {
		const pending = pendingColorsRef.current
		const echoIndex = pending.findIndex( ( { raw, saved } ) => saved === value || raw === extractedValue )
		if ( echoIndex !== -1 ) {
			// This is one of our own picker changes coming back (maybe an older
			// one), so the picker already shows the right color.
			pending.splice( 0, echoIndex + 1 )
			return
		}
		// Changed somewhere else (palette, reset, undo, another block or
		// state), so show it in the picker.
		pendingColorsRef.current = []
		setPickerColor( extractedValue )
	}, [ value ] )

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
						const saved = preOnChange( newValue, value )
						// Keep only the latest few, in case the store never sends some back.
						pendingColorsRef.current = [ ...pendingColorsRef.current.slice( -19 ), { raw: newValue, saved } ]
						setPickerColor( newValue )
						onChange( saved )
					} }
					color={ pickerColor }
					enableAlpha={ true }
				/>
			}
			{ ( props.hasGradientPicker ? ! tab : ! isGradient ) && // Gradient already has it's own palette list of gradients. No need for this.
				<ColorPalette
					value={ value }
					onChange={ newValue => {
						const colorObject = getColorObjectByColorValue( allColors, newValue )
						const filteredValue = applyFilters(
							'stackable.color-palette-control.change',
							newValue,
							colorObject
						)
						const saved = preOnChange( filteredValue, value )

						// A palette selection is an explicit user action, so it takes
						// precedence over any pending drag color in the picker display.
						setPickerColor( extractColor( saved ) )

						onChange( saved )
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
