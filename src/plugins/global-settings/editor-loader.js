/**
 * This loads the global styles in the editor.
 */

/**
 * Internal dependencies
 */
import { GlobalColorSchemeStyles } from './color-schemes'
import { GlobalColorStyles } from './colors'
import { GlobalTypographyStyles } from './typography'
import { GlobalSpacingAndBordersStyles } from './spacing-and-borders'
import { GlobalButtonsAndIconsStyles } from './buttons-and-icons'
import { GlobalPresetControlsStyles } from './preset-controls'
import { GlobalBlockStyles } from './block-styles'
import {
	markLiveGlobalStyle,
	placeLiveGlobalStyles,
} from './dedupe-editor-global-styles'

/**
 * External dependencies
 */
import { useDeviceType } from '~stackable/hooks'
import { createRoot } from '~stackable/util'

/** WordPress dependencies
 */
import { registerPlugin } from '@wordpress/plugins'
import { useEffect } from '@wordpress/element'
import { __ } from '@wordpress/i18n'
import { useSelect } from '@wordpress/data'
import domReady from '@wordpress/dom-ready'
import { addFilter } from '@wordpress/hooks'

const GlobalSettingsLoader = () => {
	const deviceType = useDeviceType()
	const editorDom = useSelect( select => {
		return select( 'stackable/editor-dom' ).getEditorDom()
	} )

	/**
	 * Render the global colors and typography in Gutenberg
	 *
	 * WordPress 5.8 introduces block templates.
	 * When editing blocks inside a template window, the editor is mounted inside
	 * an `iframe` DOMElement. For the styles to work, we need to mount the styles inside
	 * the iframe document.
	 *
	 * @since 2.17.2
	 */
	useEffect( () => {
		const editorBody = editorDom?.closest( 'body' )
		const editorHead = editorBody?.ownerDocument?.head

		if ( ! editorHead ) {
			return undefined
		}

		// One shared placer for every Design System style tag: typography,
		// colors, color schemes, spacing, buttons, presets, and block styles.
		return placeLiveGlobalStyles( editorHead, [
			globalTypographyWrapper,
			globalColorWrapper,
			globalSpacingAndBorderWrapper,
			globalButtonsAndIconsWrapper,
			globalColorSchemesWrapper,
			globalPresetControlsWrapper,
			globalBlockStylesWrapper,
		] )
	}, [ deviceType, editorDom ] )

	return null
}

registerPlugin( 'stackable-global-settings-loader', {
	render: GlobalSettingsLoader,
} )

const globalTypographyWrapper = document?.createElement( 'style' )
const globalColorWrapper = document?.createElement( 'style' )
const globalSpacingAndBorderWrapper = document?.createElement( 'style' )
const globalButtonsAndIconsWrapper = document?.createElement( 'style' )
const globalColorSchemesWrapper = document?.createElement( 'style' )
const globalPresetControlsWrapper = document?.createElement( 'style' )
const globalBlockStylesWrapper = document?.createElement( 'style' )

markLiveGlobalStyle( globalTypographyWrapper, 'stk-global-typography-styles' )
markLiveGlobalStyle( globalColorWrapper, 'stk-global-color-styles' )
markLiveGlobalStyle( globalSpacingAndBorderWrapper, 'stk-global-spacing-and-borders-styles' )
markLiveGlobalStyle( globalButtonsAndIconsWrapper, 'stk-global-buttons-and-icons-styles' )
markLiveGlobalStyle( globalColorSchemesWrapper, 'stk-global-color-schemes-styles' )
markLiveGlobalStyle( globalPresetControlsWrapper, 'stk-global-preset-controls-styles' )
markLiveGlobalStyle( globalBlockStylesWrapper, 'stk-global-block-styles' )

addFilter( 'stackable.global-styles.ids', 'stackable/global-settings', styleIds => {
	styleIds.push(
		'stk-global-typography-styles',
		'stk-global-color-styles',
		'stk-global-spacing-and-borders-styles',
		'stk-global-buttons-and-icons-styles',
		'stk-global-color-schemes-styles',
		'stk-global-preset-controls-styles'
	)

	return styleIds
} )

domReady( () => {
	document?.head?.appendChild( globalTypographyWrapper )
	document?.head?.appendChild( globalColorWrapper )
	document?.head?.appendChild( globalSpacingAndBorderWrapper )
	document?.head?.appendChild( globalButtonsAndIconsWrapper )
	document?.head?.appendChild( globalColorSchemesWrapper )
	document?.head?.appendChild( globalPresetControlsWrapper )
	document?.head?.appendChild( globalBlockStylesWrapper )
	createRoot( globalTypographyWrapper ).render( <GlobalTypographyStyles /> )
	createRoot( globalColorWrapper ).render( <GlobalColorStyles /> )
	createRoot( globalSpacingAndBorderWrapper ).render( <GlobalSpacingAndBordersStyles /> )
	createRoot( globalButtonsAndIconsWrapper ).render( <GlobalButtonsAndIconsStyles /> )
	createRoot( globalColorSchemesWrapper ).render( <GlobalColorSchemeStyles /> )
	createRoot( globalPresetControlsWrapper ).render( <GlobalPresetControlsStyles /> )
	createRoot( globalBlockStylesWrapper ).render( <GlobalBlockStyles /> )
} )
