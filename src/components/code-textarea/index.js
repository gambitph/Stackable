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
	onChangeRef.current = props.onChange

	const uniqueId = useMemo( () => _uniqueId( 'ugb-code-textarea-' ), [] )

	const debouncedOnChange = useRef( props.debounceWait > 0
		? debounce( value => {
			onChangeRef.current( value )
		}, props.debounceWait, { leading: true } )
		: value => onChangeRef.current( value )
	)

	const onChangeHandler = useCallback( editor => {
		const value = editor.getValue ? editor.getValue() : editor
		setValue( value )
		debouncedOnChange.current( value )
	}, [] )

	useEffect( () => {
		setValue( props.value )
		const editor = codeMirror?.codemirror
		if ( editor?.getValue && editor.getValue() !== props.value ) {
			editor.setValue( props.value )
		}
	}, [ props.value, codeMirror ] )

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
		value={ value }
		onChange={ onChangeHandler }
	/>
}

const CODE_TEXTAREA_DEFAULT_PROPS = {
	value: '',
	onChange: () => {},
	editorSettings: {},
	debounceWait: 500,
}

export default CodeTextarea
