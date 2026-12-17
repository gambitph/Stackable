/**
 * Internal dependencies
 */
import blockStyles from './style'

/**
 * External dependencies
 */
import { version as VERSION, i18n } from 'stackable'
import classnames from 'classnames'
import {
	InspectorBottomTip,
	InspectorStyleControls,
	InspectorTabs,
	InspectorGate,
	AdvancedToggleControl,
	InspectorLayoutControls,
	FourRangeControl,
	useBlockCssGenerator,
} from '~stackable/components'
import {
	BlockDiv,
	ContainerDiv,
	ConditionalDisplay,
	Alignment,
	getAlignmentClasses,
	useMarginAutoInnerBlockClass,
	EffectsAnimations,
	CustomAttributes,
	CustomCSS,
	Responsive,
	Advanced,
	MarginBottom,
	Transform,
	ContentAlign,
	BlockLink,
	getContentAlignmentClasses,
} from '~stackable/block-components'
import {
	withBlockAttributeContext,
	withBlockStyleContext,
	withBlockWrapperIsHovered,
	withQueryLoopContext,
} from '~stackable/higher-order'
import {
	useInnerBlocksInfo,
	useBlockLayoutDefaults,
	usePresetControls,
} from '~stackable/hooks'

/**
 * WordPress dependencies
 */
import { InnerBlocks } from '@wordpress/block-editor'
import { compose } from '@wordpress/compose'
import { __ } from '@wordpress/i18n'
import { memo } from '@wordpress/element'

const Edit = props => {
	const {
		className,
	} = props

	const { hasInnerBlocks } = useInnerBlocksInfo( props.clientId )
	const blockAlignmentClass = getAlignmentClasses( props.attributes )
	const marginAutoInnerBlockClass = useMarginAutoInnerBlockClass( props.clientId )

	const blockClassNames = classnames( [
		className,
		'stk-block-section',
	] )

	const contentClassNames = classnames( [
		'stk-inner-blocks',
		blockAlignmentClass,
		marginAutoInnerBlockClass,
		`stk-${ props.attributes.uniqueId }-inner-blocks`,
		{ 'stk--align-last-block-to-bottom': props.attributes.alignLastBlockToBottom },
	], getContentAlignmentClasses( props.attributes ) )

	const blockCss = useBlockCssGenerator( {
		attributes: props.attributes,
		blockStyles,
		clientId: props.clientId,
		context: props.context,
		setAttributes: props.setAttributes,
		blockState: props.blockState,
		version: VERSION,
	} )

	return (
		<>
			<InspectorGate>
				<InspectorControls
					alignLastBlockToBottom={ props.attributes.alignLastBlockToBottom }
					setAttributes={ props.setAttributes }
				/>
			</InspectorGate>
			<BlockDiv
				blockHoverClass={ props.blockHoverClass }
				clientId={ props.clientId }
				attributes={ props.attributes }
				className={ blockClassNames }
			>
				{ blockCss && <style key="block-css">{ blockCss }</style> }
				<CustomCSS mainBlockClass="stk-block-section" />

				<ContainerDiv className="stk-block-content">
					<div className={ classnames( contentClassNames, 'stk-section-inner' ) }>
						<InnerBlocks />
					</div>
				</ContainerDiv>
			</BlockDiv>
			{ props.isHovered && hasInnerBlocks && <MarginBottom /> }
		</>
	)
}

const InspectorControls = memo( props => {
	const { getPlaceholder } = useBlockLayoutDefaults()
	const presets = usePresetControls( 'spacingSizes' )
		?.getPresetMarks( { addNonePreset: true } ) || null

	return (
		<>
			<InspectorTabs />
			<InspectorLayoutControls>
				<FourRangeControl
					label={ __( 'Section Spacing', i18n ) }
					attribute="containerSpacing"
					responsive="all"
					units={ [ 'px', 'em', 'vw' ] }
					defaultLocked={ true }
					min={ [ 0, 0 ] }
					sliderMax={ [ 200, 30 ] }
					placeholder={ getPlaceholder( 'column-margin' ) }
					helpTooltip={ {
						video: 'inner-block-padding',
						description: __( 'Sets the spacing between the section\'s content and its container.', i18n ),
					} }
					visualGuide={ {
						selector: '.stk-%s-container > .stk-section-inner',
						highlight: 'margin',
					} }
					marks={ presets }
				/>
			</InspectorLayoutControls>

			<ContentAlign.InspectorControls />
			<Alignment.InspectorControls
				hasContainerSize={ true }
				hasColumnAlignment={ true }
				hasContainerHeight={ false }
			/>
			<BlockDiv.InspectorControls />
			<BlockLink.InspectorControls />
			<ContainerDiv.InspectorControls
				sizeSelector=".stk-block-content"
				hasContentVerticalAlign={ true }
			/>
			<Advanced.InspectorControls />
			<Transform.InspectorControls />
			<EffectsAnimations.InspectorControls />
			<CustomAttributes.InspectorControls linkAttributeName="blockLinkCustomAttributes" />
			<CustomCSS.InspectorControls mainBlockClass="stk-block-section" />
			<Responsive.InspectorControls />
			<ConditionalDisplay.InspectorControls />
			<InspectorLayoutControls>
				<AdvancedToggleControl
					label={ __( 'Align Last Block to Bottom', i18n ) }
					checked={ props.alignLastBlockToBottom }
					onChange={ alignLastBlockToBottom => props.setAttributes( { alignLastBlockToBottom } ) }
				/>
			</InspectorLayoutControls>
			<InspectorStyleControls>
				<InspectorBottomTip />
			</InspectorStyleControls>
		</>
	)
} )

export default compose(
	withBlockWrapperIsHovered,
	withQueryLoopContext,
	withBlockAttributeContext,
	withBlockStyleContext( blockStyles ),
)( Edit )
