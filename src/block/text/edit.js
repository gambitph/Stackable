/**
 * Internal dependencies
 */
import blockStyles from './style'
import { useOnPaste } from './util'

/**
 * External dependencies
 */
import {
	BlockDiv,
	CustomCSS,
	Responsive,
	Advanced,
	Typography,
	getTypographyClasses,
	getAlignmentClasses,
	Alignment,
	MarginBottom,
	CustomAttributes,
	EffectsAnimations,
	ConditionalDisplay,
	Transform,
} from '~stackable/block-components'
import { useParentBlock } from '~stackable/hooks'
import {
	version as VERSION,
	i18n,
	settings,
} from 'stackable'
import classnames from 'classnames'
import {
	InspectorTabs,
	InspectorGate,
	AdvancedRangeControl,
	InspectorLayoutControls,
	useBlockCssGenerator,
} from '~stackable/components'
import {
	withBlockAttributeContext,
	withBlockStyleContext,
	withBlockWrapperIsHovered,
	withQueryLoopContext,
} from '~stackable/higher-order'
import { createBlockCompleter } from '~stackable/util'

/**
 * WordPress dependencies
 */
import { sprintf, __ } from '@wordpress/i18n'
import { addFilter, applyFilters } from '@wordpress/hooks'
import { compose } from '@wordpress/compose'
import { useSelect } from '@wordpress/data'
import { memo } from '@wordpress/element'

/**
 * Add `autocompleters` support for stackable/text
 *
 * @see ~stackable/util/blocks#createBlockCompleter
 */
addFilter( 'editor.Autocomplete.completers', 'stackable/text', ( filteredCompleters, name ) => {
	if ( name === 'stackable/text' ) {
		return [ ...filteredCompleters, createBlockCompleter() ]
	}
	return filteredCompleters
} )

const Edit = props => {
	const {
		className,
		onReplace,
		onRemove,
		mergeBlocks,
		clientId,
	} = props

	const textClasses = getTypographyClasses( props.attributes )
	const blockAlignmentClass = getAlignmentClasses( props.attributes )

	const parentBlock = useParentBlock( clientId )
	const {
		isFirstBlock, isLastBlock,
	} = useSelect(
		select => {
			const {
				getBlockOrder, getBlockRootClientId,
			} =
				select( 'core/block-editor' )

			const rootClientId = getBlockRootClientId( clientId )
			const parentInnerBlocks = getBlockOrder( rootClientId )

			return {
				isFirstBlock: parentInnerBlocks.indexOf( clientId ) === 0,
				isLastBlock: parentInnerBlocks.indexOf( clientId ) === parentInnerBlocks.length - 1,
			}
		},
		[ clientId ]
	)

	const enableColumns = applyFilters( 'stackable.text.edit.enable-column', true, parentBlock )

	const blockClassNames = classnames( [
		className,
		'stk-block-text',
	] )

	const textClassNames = classnames( [
		'stk-block-text__text',
		textClasses,
		blockAlignmentClass,
	] )

	const placeholder = applyFilters( 'stackable.text.edit.placeholder', __( 'Type / to choose a block', i18n ), {
		parentBlock, isFirstBlock, isLastBlock,
	} )

	// Generate the CSS styles for the block.
	const blockCss = useBlockCssGenerator( {
		attributes: props.attributes,
		blockStyles,
		clientId: props.clientId,
		context: props.context,
		setAttributes: props.setAttributes,
		blockState: props.blockState,
		version: VERSION,
	} )

	const onPaste = useOnPaste( clientId )

	return (
		<>
			<InspectorGate>
				<InspectorControls
					enableColumns={ enableColumns }
					blockState={ props.blockState }
				/>
			</InspectorGate>

			{ blockCss && <style key="block-css">{ blockCss }</style> }
			<CustomCSS mainBlockClass="stk-block-text" />

			<BlockDiv
				blockHoverClass={ props.blockHoverClass }
				clientId={ props.clientId }
				attributes={ props.attributes }
				className={ blockClassNames }
			>
				<Typography
					tagName={ props.attributes.innerTextTag || 'p' }
					className={ textClassNames }
					placeholder={ placeholder }
					onMerge={ mergeBlocks }
					onRemove={ onRemove }
					onReplace={ onReplace }
					// Only use the custom onPaste (for pasting block) when text is the default block and the current text is empty
					onPaste={ settings.stackable_enable_text_default_block && props.attributes.text === '' ? onPaste : undefined }
				/>
			</BlockDiv>
			{ props.isHovered && <MarginBottom /> }
		</>
	)
}

// Inspector controls for the block, it's important that we only pass only the
// props used by controls to prevent rerenders of all the inspector controls.
const InspectorControls = memo( props => {
	return (
		<>
			<InspectorTabs />

			<Typography.InspectorControls
				{ ...props }
				hasTextTag={ false }
				isMultiline={ true }
				initialOpen={ true }
				hasTextShadow={ true }
			/>
			<Alignment.InspectorControls
				labelContentAlign={ sprintf( __( '%s Alignment', i18n ), __( 'Text', i18n ) ) }
				hasContentJustify={ true }
			/>
			{ props.enableColumns && (
				<InspectorLayoutControls>
					<AdvancedRangeControl
						label={ __( 'Columns', i18n ) }
						allowReset={ true }
						attribute="columns"
						min="1"
						sliderMax="3"
						step="1"
						placeholder="1"
						responsive="all"
					/>

					<AdvancedRangeControl
						label={ __( 'Column Gap', i18n ) }
						allowReset={ true }
						attribute="columnGap"
						min="0"
						sliderMax="50"
						responsive="all"
					/>
				</InspectorLayoutControls>
			) }

			<BlockDiv.InspectorControls />
			<Advanced.InspectorControls />
			<Transform.InspectorControls />

			<EffectsAnimations.InspectorControls />
			<CustomAttributes.InspectorControls />
			<CustomCSS.InspectorControls mainBlockClass="stk-block-text" />
			<Responsive.InspectorControls />
			<ConditionalDisplay.InspectorControls />
		</>
	)
} )

export default compose(
	withBlockWrapperIsHovered,
	withQueryLoopContext,
	withBlockAttributeContext,
	withBlockStyleContext( blockStyles )
)( Edit )
