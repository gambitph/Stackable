/**
 * External dependencies
 */
import classnames from 'classnames'
import { flushSync } from 'react-dom'
import { i18n } from 'stackable'

/**
 * WordPress dependencies
 */
import { URLInput } from '@wordpress/block-editor'
import { __ } from '@wordpress/i18n'
import {
	useEffect, useRef, useState,
} from '@wordpress/element'

/**
 * Internal dependencies
 */
import DynamicContentControl, { useDynamicContentControlProps } from '../dynamic-content-control'
import AdvancedControl, { extractControlProps } from '../base-control2'
import { useControlHandlers } from '../base-control2/hooks'
import { ResetButton } from '../base-control2/reset-button'
import {
	isValidLinkValue,
	normalizeLinkValue,
} from './validate'
import { getPropsWithDefaults } from '../../util/props'

const LinkControl = incomingProps => {
	const props = getPropsWithDefaults( incomingProps, LINK_CONTROL_DEFAULT_PROPS )
	const [ _value, _onChange ] = useControlHandlers( props.attribute, props.responsive, props.hover, props.valueCallback, props.changeCallback )
	const [ propsToPass, controlProps ] = extractControlProps( props )
	const {
		isDynamic,
		showSuggestions,
		...inputProps
	} = propsToPass

	const value = typeof props.value === 'undefined' ? _value : props.value
	const onChange = typeof props.onChange === 'undefined' ? _onChange : props.onChange
	const urlError = value && ! isValidLinkValue( value )
		? __( 'Please enter a valid URL.', i18n )
		: ''

	const dynamicContentProps = useDynamicContentControlProps( { value, onChange } )
	// Gutenberg URLInput searches whenever the value is not a full URL. Relative
	// paths like /about are not full URLs, so selecting the block would open the
	// suggestions Popover. Closed inspector panels hide this field with
	// display:none, and that Popover then sits at 0,0 as an empty box in the
	// top-left of the editor. Keep suggestions closed until the field is focused.
	const [ isUrlInputFocused, setIsUrlInputFocused ] = useState( false )
	const blurSuggestionsTimeout = useRef()

	useEffect( () => {
		return () => window.clearTimeout( blurSuggestionsTimeout.current )
	}, [] )

	const classNames = classnames( [
		'stk-link-control',
		props.className,
	], {
		'stk--has-value': value,
		'stk-link-control--invalid': urlError,
	} )

	const handleBlur = () => {
		const normalized = normalizeLinkValue( value )
		if ( normalized !== value ) {
			onChange( normalized )
		}

		// Suggestions render in a Popover portal. Closing on the same tick would
		// unmount them before a suggestion click can land.
		window.clearTimeout( blurSuggestionsTimeout.current )
		blurSuggestionsTimeout.current = window.setTimeout( () => setIsUrlInputFocused( false ) )
	}

	return (
		<AdvancedControl
			{ ...controlProps }
			className={ classNames }
			help={ urlError || controlProps.help }
		>
			<DynamicContentControl
				type={ [ 'link', 'image-url' ] }
				enable={ isDynamic }
				{ ...dynamicContentProps }
			>
				<div
					className="stk-link-control__input"
					onFocusCapture={ () => {
						window.clearTimeout( blurSuggestionsTimeout.current )
						// WordPress 7.0 and 7.1 URLInput searches on focus only if
						// suggestions are already on. A normal setState would turn
						// them on after that handler, so Tab into a relative URL
						// would not open suggestions. flushSync re-renders first.
						flushSync( () => setIsUrlInputFocused( true ) )
					} }
					onBlur={ handleBlur }
				>
					<URLInput
						{ ...inputProps }
						value={ value }
						onChange={ onChange }
						disableSuggestions={ ! showSuggestions || ! isUrlInputFocused }
						autoFocus={ false } // eslint-disable-line
					/>
				</div>
			</DynamicContentControl>
			<ResetButton
				allowReset={ props.allowReset && ! props.dynamic }
				value={ value }
				onChange={ () => onChange( '' ) }
			/>
		</AdvancedControl>
	)
}

const LINK_CONTROL_DEFAULT_PROPS = {
	className: '',
	label: '',
	screens: [ 'desktop' ],
	help: '',
	value: undefined,
	onChange: undefined,
	showSuggestions: true,
	isDynamic: true,
	allowReset: true,
}

export default LinkControl
