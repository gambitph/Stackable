/**
 * External dependencies
 */
import classnames from 'classnames'

/**
 * WordPress dependencies
 */
import { useSelect } from '@wordpress/data'

export const getBlockOrientation = ( { innerBlockOrientation } ) => {
	return innerBlockOrientation || 'vertical'
}

export const getAlignmentClasses = attributes => {
	const innerBlocksClass = classnames( {
		// Use alignment class for aligning text.
		[ `has-text-align-${ attributes.contentAlign }` ]: attributes.contentAlign,
		[ `has-text-align-${ attributes.contentAlignTablet }-tablet` ]: attributes.contentAlignTablet,
		[ `has-text-align-${ attributes.contentAlignMobile }-mobile` ]: attributes.contentAlignMobile,

		// We need to put this in a class to we can also target horizontal
		// orientations in css.
		[ `stk--block-horizontal-flex` ]: attributes.innerBlockOrientation === 'horizontal',
		[ `stk--block-horizontal-flex-tablet` ]: attributes.innerBlockOrientationTablet === 'horizontal' || ( ! attributes.innerBlockOrientationTablet && attributes.innerBlockOrientation === 'horizontal' ),
		[ `stk--block-horizontal-flex-mobile` ]: attributes.innerBlockOrientationMobile === 'horizontal' || ( ! attributes.innerBlockOrientationMobile && attributes.innerBlockOrientationTablet === 'horizontal' ) || ( ! attributes.innerBlockOrientationMobile && ! attributes.innerBlockOrientationTablet && attributes.innerBlockOrientation === 'horizontal' ),

		// We need to put this class to make the
		'stk--column-flex': attributes.innerBlockJustify || attributes.innerBlockAlign,

		// We need to add our own class so we won't have to worry about rules
		// being applied to the nested children of our blocks.
		[ `stk--block-align-${ attributes.uniqueId }` ]:
			attributes.rowAlign || attributes.rowAlignTablet || attributes.rowAlignMobile,
	} )

	return innerBlocksClass
}

/**
 * Editor only. Returns the class `stk--has-margin-auto-inner-block` when one of
 * the block's direct inner blocks has its top or bottom margin set to "auto".
 * Put it on the element that holds the `<InnerBlocks />`.
 *
 * The editor styles in block-components/alignment/editor.scss use this class to
 * give that element its full height, so the auto margin can push the inner
 * block down or up like it does in the frontend. We read this from the block
 * editor store instead of using a CSS `:has()` rule, because the browser had
 * to recheck that `:has()` rule on every change in the editor, which was slow.
 *
 * @param {string} clientId The client ID of the block that holds the inner blocks.
 *
 * @return {string} The class name, or an empty string.
 */
export const useMarginAutoInnerBlockClass = clientId => {
	const hasMarginAutoInnerBlock = useSelect( select => {
		const {
			getBlockOrder, getBlockName, getBlockAttributes,
		} = select( 'core/block-editor' )

		return getBlockOrder( clientId ).some( innerBlockClientId => {
			// Columns are wrapped in a resizable box in the editor, so their
			// auto margins never took part in this layout. Keep it that way.
			if ( getBlockName( innerBlockClientId ) === 'stackable/column' ) {
				return false
			}
			const { blockMargin } = getBlockAttributes( innerBlockClientId ) || {}
			return blockMargin?.top === 'auto' || blockMargin?.bottom === 'auto'
		} )
	}, [ clientId ] )

	return hasMarginAutoInnerBlock ? 'stk--has-margin-auto-inner-block' : ''
}
