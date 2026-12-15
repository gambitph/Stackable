/**
 * External dependencies
 */
import {
	getBlockStyle, useBlockAttributesContext, useBlockSetAttributesContext,
} from '~stackable/hooks'

/**
 * WordPress dependencies
 */
import TokenList from '@wordpress/token-list'
import { select } from '@wordpress/data'
import { useBlockEditContext } from '@wordpress/block-editor'
import { StyleControl } from '~stackable/components'

/**
 * Replaces the active style in the block's className.
 *
 * @param {string}  className   Class name.
 * @param {Object?} activeStyle The replaced style.
 * @param {Object}  newStyle    The replacing style.
 *
 * @return {string} The updated className.
 */
export function replaceActiveStyle( className, activeStyle, newStyle ) {
	const list = new TokenList( className )

	if ( activeStyle ) {
		list.remove( 'is-style-' + activeStyle.name )
	}

	if ( newStyle.name !== 'default' ) {
		list.add( 'is-style-' + newStyle.name )
	}

	return list.value
}

const BlockStyles = props => {
	const { styles } = props
	const { clientId } = useBlockEditContext()
	// Only watch the class name (it holds the active style), so typing in the
	// block or changing other settings doesn't re-render this control.
	const className = useBlockAttributesContext( attributes => attributes?.className ) || ''
	const setAttributes = useBlockSetAttributesContext()
	const activeStyle = getBlockStyle( styles, className )

	const onSelect = style => {
		const styleClassName = replaceActiveStyle(
			className,
			activeStyle,
			style
		)

		// Selecting a new style can update other attributes too. Those need
		// all the block's current attributes, so read them now.
		const attributes = select( 'core/block-editor' ).getBlockAttributes( clientId )
		const updatedAttributes = ! style.onSelect ? {} : style.onSelect( attributes, props )

		setAttributes( {
			...updatedAttributes,
			className: styleClassName,
		} )
	}

	return (
		<StyleControl
			options={ styles }
			onSelect={ onSelect }
			value={ activeStyle.name }
			activeProperty="name"
		/>
	)
}

export default BlockStyles
