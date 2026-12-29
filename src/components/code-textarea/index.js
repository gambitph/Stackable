/**
 * External dependencies
 */
import { debounce, uniqueId as _uniqueId } from 'lodash'

/**
 * WordPress dependencies
 */
import { defaultSettings, initialize } from '@wordpress/codeEditor'
import {
	useEffect, useState, useMemo, useRef, useCallback,
} from '@wordpress/element'
import deepmerge from 'deepmerge'
import { useOnScreenOnce } from '~stackable/hooks'
import { getPropsWithDefaults } from '../../util/props'

const CodeTextarea = incomingProps => {
	const props = getPropsWithDefaults( incomingProps, CODE_TEXTAREA_DEFAULT_PROPS )
	const [ value, setValue ] = useState( props.value )
	const [ codeMirror, setCodeMirror ] = useState( null )
	const textAeraRef = useRef()
	const isOnScreen = useOnScreenOnce( textAeraRef )
	const onChangeRef = useRef( props.onChange )
	const lastEmittedValue = useRef()
	onChangeRef.current = props.onChange

	const uniqueId = useMemo( () => _uniqueId( 'ugb-code-textarea-' ), [] )

	const emitChange = value => {
		lastEmittedValue.current = value
		onChangeRef.current( value )
	}
	const debouncedOnChange = useRef( props.debounceWait > 0
		? debounce( emitChange, props.debounceWait, { leading: true } )
		: emitChange
	)

	const onChangeHandler = useCallback( ( editor, change ) => {
		if ( change?.origin === 'setValue' ) {
			return
		}
		const value = editor.getValue ? editor.getValue() : editor
		setValue( value )
		debouncedOnChange.current( value )
	}, [] )

	useEffect( () => {
		// An echoed save can be older than the text still being typed.
		if ( props.value === lastEmittedValue.current ) {
			return
		}
		lastEmittedValue.current = undefined
		debouncedOnChange.current.cancel?.()
		setValue( props.value )
		const editor = codeMirror?.codemirror
		if ( editor?.getValue && editor.getValue() !== props.value ) {
			editor.setValue( props.value )
		}
	}, [ props.value, codeMirror ] )

	useEffect( () => {
		const editor = codeMirror?.codemirror
		const inputField = editor?.getWrapperElement?.().querySelector( '[contenteditable="true"]' ) || editor?.getInputField?.()
		if ( ! inputField ) {
			return
		}
		textAeraRef.current?.removeAttribute( 'aria-label' )
		if ( props.label ) {
			inputField.setAttribute( 'aria-label', props.label )
		} else {
			inputField.removeAttribute( 'aria-label' )
		}
	}, [ codeMirror, props.label ] )

	// Initialize CodeMirror - we need to initialize it if it's on screen or else it will look broken.
	useEffect( () => {
		let initializedCodeMirror = null
		if ( initialize && isOnScreen ) {
			initializedCodeMirror = initialize( uniqueId, deepmerge( defaultSettings, props.editorSettings ) )
			setCodeMirror( initializedCodeMirror )
			initializedCodeMirror.codemirror.on( 'change', onChangeHandler )
		}

		return () => {
			debouncedOnChange?.current?.cancel?.()
			initializedCodeMirror?.codemirror.off( 'change', onChangeHandler )
		}
	}, [ isOnScreen ] )

	return <textarea
		ref={ textAeraRef }
		className="ugb-code-textarea"
		id={ uniqueId }
		aria-label={ codeMirror ? undefined : props.label || undefined }
		value={ value }
		onChange={ onChangeHandler }
	/>
}

const CODE_TEXTAREA_DEFAULT_PROPS = {
	value: '',
	onChange: () => {},
	label: '',
	editorSettings: {},
	debounceWait: 500,
}

export default CodeTextarea
