/**
 * Internal dependencies
 */
import { useInternalValue } from '~stackable/hooks'
import AdvancedControl, { extractControlProps } from '../base-control2'
import { useControlHandlers } from '../base-control2/hooks'
import { ResetButton } from '../base-control2/reset-button'
import DynamicContentControl, { useDynamicContentControlProps } from '../dynamic-content-control'

/**
 * WordPress dependencies
 */
import { TextControl, TextareaControl } from '@wordpress/components'
import {
	memo, useCallback, useLayoutEffect, useState,
} from '@wordpress/element'

/**
 * External dependencies
 */
import classnames from 'classnames'
import { isEqual } from 'lodash'
import { getPropsWithDefaults } from '../../util/props'

const AdvancedTextControl = memo( incomingProps => {
	const props = getPropsWithDefaults( incomingProps, ADVANCED_TEXT_CONTROL_DEFAULT_PROPS )
	const [ value, onChange ] = useControlHandlers( props.attribute, props.responsive, props.hover, props.valueCallback, props.changeCallback )
	const [ propsToPass, controlProps ] = extractControlProps( props )
	const {
		isDynamic,
		isMultiline,
		changeDynamicContent: _changeDynamicContent,
		isFormatType,
		value: _value, // The input gets its value below.
		...inputProps
	} = propsToPass

	const changeDynamicContent = typeof _changeDynamicContent !== 'undefined'
		? _changeDynamicContent
		: typeof props.onChange === 'undefined' ? onChange : props.onChange

	const dynamicContentProps = useDynamicContentControlProps( {
		value: typeof props.value === 'undefined' ? value : props.value,
		onChange: changeDynamicContent,
		isFormatType,
	} )

	// Track the value internally, because if not the value will be updated on
	// every render and will make the cursor jump to the end.
	const [ internalValue, setInternalValue ] = useInternalValue( typeof props.value === 'undefined' ? value : props.value )
	const _onChange = typeof props.onChange === 'undefined' ? onChange : props.onChange
	const internalOnChange = value => {
		setInternalValue( value )
		_onChange( value )
	}

	const TextInput = isMultiline ? TextareaControl : TextControl

	// A controlled <textarea> makes React also rewrite the text inside the
	// element on every change (it keeps its default value in sync). In the
	// sidebar, that DOM change makes the browser restyle hundreds of elements
	// on every key typed in the block. So the textarea is left uncontrolled,
	// and only its value is updated here, before it's painted. It looks and
	// works the same, and typing inside it doesn't move the cursor.

	const [ textarea, setTextarea ] = useState( null )
	const textareaRef = useCallback( node => {
		setTextarea( node )
	}, [] )

	useLayoutEffect( () => {
		const text = internalValue ?? ''
		if ( isMultiline && textarea && textarea.value !== text ) {
			textarea.value = text
		}
	}, [ isMultiline, internalValue, textarea ] )

	const valueProps = isMultiline ? { ref: textareaRef } : { value: internalValue }

	return (
		<AdvancedControl
			className={ props.className }
			{ ...controlProps }
		>
			<DynamicContentControl
				enable={ isDynamic }
				hasPanelModifiedIndicator={ props.hasPanelModifiedIndicator }
				{ ...dynamicContentProps }
			>
				<TextInput
					{ ...inputProps }
					{ ...valueProps }
					onChange={ internalOnChange }
					className={ classnames( propsToPass.className, 'ugb-advanced-text-control' ) }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
				/>
			</DynamicContentControl>
			<ResetButton
				allowReset={ controlProps.allowReset && ! props.isDynamic }
				value={ internalValue }
				default={ props.default }
				onChange={ internalOnChange }
				hasPanelModifiedIndicator={ props.hasPanelModifiedIndicator }
			/>
		</AdvancedControl>
	)
}, isEqual )

const ADVANCED_TEXT_CONTROL_DEFAULT_PROPS = {
	className: '',
	isMultiline: false,
	allowReset: true,
	default: '',

	attribute: '',
	responsive: false,
	hover: false,
	isDynamic: false,
	isFormatType: true,

	value: undefined,
	onChange: undefined,
	// Allow custom onChange when dynamic content is changed.
	changeDynamicContent: undefined,

	hasPanelModifiedIndicator: true,
}

export default AdvancedTextControl
