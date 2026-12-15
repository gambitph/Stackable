/**
 * Internal dependencies
 */
import blockStyles from './style'
import { withActiveTab } from './with-active-tab'

/**
 * External dependencies
 */
import { i18n, version as VERSION } from 'stackable'
import classnames from 'classnames'
import {
	AdvancedToggleControl,
	AdvancedRangeControl,
	AdvancedSelectControl,
	AdvancedToolbarControl,
	ControlSeparator,
	InspectorLayoutControls,
	InspectorTabs,
	InspectorGate,
	useBlockCssGenerator,
} from '~stackable/components'
import {
	BlockDiv,
	MarginBottom,
	getAlignmentClasses,
	useMarginAutoInnerBlockClass,
	Advanced,
	CustomCSS,
	Responsive,
	CustomAttributes,
	EffectsAnimations,
	ConditionalDisplay,
	Separator,
	getSeparatorClasses,
	Transform,
	ContentAlign,
	getContentAlignmentClasses,
	ColumnsControl,
} from '~stackable/block-components'
import { InnerBlocks } from '@wordpress/block-editor'
import {
	withBlockAttributeContext,
	withBlockStyleContext,
	withBlockWrapperIsHovered,
	withQueryLoopContext,
} from '~stackable/higher-order'

/**
 * WordPress dependencies
 */
import { compose } from '@wordpress/compose'
import {
	dispatch, select, useSelect,
} from '@wordpress/data'
import { __, sprintf } from '@wordpress/i18n'
import { memo } from '@wordpress/element'

const TEMPLATE = [
	[ 'stackable/tab-labels', {
		tabLabels: [
			{ label: sprintf( __( 'Tab %d', i18n ), 1 ), icon: '' },
			{ label: sprintf( __( 'Tab %d', i18n ), 2 ), icon: '' },
			{ label: sprintf( __( 'Tab %d', i18n ), 3 ), icon: '' },
		],
		blockShadow: 'inset 0px -1px 0px 0px rgba(0,0,0, 0.1)',
		tabBorderType: 'solid',
		tabBorderColor: 'transparent',
		tabBorderWidth: {
			top: 0,
			right: 0,
			bottom: 2,
			left: 0,
		},
		activeTabBorderColor: '#000000',
		tabTextColor1: '#999999',
		activeTabTextColor: '#000000',
		tabTextColorHover: '#000000',
		tabIconColor1: '#909090',
		activeTabIconColor1: '#000000',
		tabIconColor1Hover: '#909090',
		activeTabIconColor1Hover: '#000000',
		tabBackgroundColor: 'transparent',
	} ],
	[ 'stackable/tab-content', {} ],
]

/**
 * Tabs hold a Tab Labels and a Tab Content block, in either order. Gets the
 * client ID of the one with the given block name.
 *
 * @param {Function} select       The data `select` function
 * @param {string}   tabsClientId Client ID of the Tabs block
 * @param {string}   name         'stackable/tab-labels' or 'stackable/tab-content'
 *
 * @return {string|undefined} The client ID
 */
const getTabBlockClientId = ( select, tabsClientId, name ) => {
	const { getBlockName, getBlockOrder } = select( 'core/block-editor' )
	const [ firstClientId, secondClientId ] = getBlockOrder( tabsClientId )
	return getBlockName( firstClientId ) === name ? firstClientId : secondClientId
}

const Edit = props => {
	const {
		className,
		clientId,
	} = props

	const separatorClass = getSeparatorClasses( props.attributes )
	const blockAlignmentClass = getAlignmentClasses( props.attributes )
	const marginAutoInnerBlockClass = useMarginAutoInnerBlockClass( props.clientId )

	// Select only IDs and counts. The inner block objects change on every
	// edit inside the tabs (like each typed letter), and selecting them would
	// re-render the whole Tabs block each time.
	const {
		hasMultiSelectedBlocks, hasInnerBlocks, tabContentClientId, tabLabelsClientId, numTabs,
	} = useSelect(
		select => {
			const { getBlockCount, getMultiSelectedBlockClientIds } = select( 'core/block-editor' )
			const tabContentClientId = getTabBlockClientId( select, clientId, 'stackable/tab-content' )
			return {
				hasMultiSelectedBlocks: getMultiSelectedBlockClientIds().length > 1,
				hasInnerBlocks: getBlockCount( clientId ) > 0,
				tabContentClientId,
				tabLabelsClientId: getTabBlockClientId( select, clientId, 'stackable/tab-labels' ),
				numTabs: tabContentClientId ? getBlockCount( tabContentClientId ) : 0,
			}
		},
		[ clientId ]
	)

	const updateColumns = ( numColumns, tabLabelsBlockClientId ) => {
		// Update the number of tab labels
		const clientId = tabLabelsBlockClientId
		const tabLabels = select( 'core/block-editor' ).getBlockAttributes( tabLabelsBlockClientId ).tabLabels

		// If we added a new tab, then add a new tab label
		if ( numColumns > tabLabels.length ) {
			const newTabLabels = [ ...tabLabels ]
			while ( newTabLabels.length < numColumns ) {
				newTabLabels.push( { label: '', icon: '' } )
			}
			// Quietly update the tab labels
			dispatch( 'core/block-editor' ).__unstableMarkNextChangeAsNotPersistent()
			dispatch( 'core/block-editor' ).updateBlockAttributes( clientId, {
				tabLabels: newTabLabels,
			} )
		} else if ( numColumns < tabLabels.length ) {
			// If we removed a tab, then remove the last tab label
			const newTabLabels = [ ...tabLabels ].slice( 0, numColumns )
			// Quietly update the tab labels
			dispatch( 'core/block-editor' ).__unstableMarkNextChangeAsNotPersistent()
			dispatch( 'core/block-editor' ).updateBlockAttributes( clientId, {
				tabLabels: newTabLabels,
			} )
		}
	}
	const blockClassNames = classnames( [
		className,
		'stk-block-tabs',
		separatorClass,
	] )

	const contentClassNames = classnames( [
		'stk-inner-blocks',
		blockAlignmentClass,
		marginAutoInnerBlockClass,
		'stk-block-content',
		{
			'stk-block-tabs--vertical': props.attributes.tabOrientation === 'vertical',
			'stk-block-tabs--horizontal': props.attributes.tabOrientation !== 'vertical',
			'stk-block-tabs--fade': props.attributes.tabPanelEffect !== 'immediate',
			'stk-block-tabs--immediate': props.attributes.tabPanelEffect === 'immediate',
		},
	], getContentAlignmentClasses( props.attributes ) )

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

	return (
		<>
			<InspectorGate>
				<InspectorControls
					tabContentClientId={ tabContentClientId }
					hasMultiSelectedBlocks={ hasMultiSelectedBlocks }
					numTabs={ numTabs }
					tabLabelsClientId={ tabLabelsClientId }
					updateColumns={ updateColumns }
					setTemplateLock={ props.setTemplateLock }
				/>
			</InspectorGate>

			<BlockDiv
				blockHoverClass={ props.blockHoverClass }
				clientId={ props.clientId }
				attributes={ props.attributes }
				className={ blockClassNames }
			>
				{ blockCss && <style key="block-css">{ blockCss }</style> }
				<CustomCSS mainBlockClass="stk-block-tabs" />

				<Separator>
					<div
						className={ contentClassNames }
						data-align={ ! props.attributes.contentAlign ? undefined // Only needed in the backend
							: props.attributes.contentAlign === 'alignwide' ? 'wide'
								: props.attributes.contentAlign === 'alignfull' ? 'full' : undefined }
					>
						<InnerBlocks
							template={ TEMPLATE }
							templateLock="insert"
							orientation={ props.attributes.tabOrientation !== '' ? 'horizontal' : 'vertical' }
						/>
					</div>
				</Separator>
			</BlockDiv>
			{ props.isHovered && hasInnerBlocks && <MarginBottom /> }
		</>
	)
}

const InspectorControls = memo( props => {
	return (
		<>
			<InspectorTabs />
			<InspectorLayoutControls>
				<ColumnsControl
					label={ __( 'Tabs', i18n ) }
					rootClientId={ props.tabContentClientId }
					onChangeCallback={ ( changeColumnsFunc, numColumns ) => {
						props.setTemplateLock( false )
						setTimeout( () => {
							changeColumnsFunc( numColumns )
							props.setTemplateLock( true )
						}, 1 )

						if ( props.hasMultiSelectedBlocks ) {
							select( 'core/block-editor' ).getMultiSelectedBlockClientIds().forEach( tabsClientId => {
								if ( select( 'core/block-editor' ).getBlockCount( tabsClientId ) ) {
									props.updateColumns( numColumns, getTabBlockClientId( select, tabsClientId, 'stackable/tab-labels' ) )
								}
							} )
						} else {
							props.updateColumns( numColumns, props.tabLabelsClientId )
						}
					} }
					newColumnAttributes={
						{
							customAttributes: [ [ 'role', 'tabpanel' ] ],
						}
					}
				/>
				<AdvancedSelectControl
					label={ __( 'Initial Tab Open', i18n ) }
					attribute="initialTabOpen"
					options={ props.tabContentClientId ? Array.from( { length: props.numTabs }, ( _, index ) => {
						return {
							value: index === 0 ? '' : index + 1,
							label: index + 1,
						}
					} ) : undefined }
				/>
				<AdvancedToggleControl
					label={ __( 'Equal tab height', i18n ) }
					attribute="equalTabHeight"
					defaultValue={ false }
				/>
				<ControlSeparator />
				<AdvancedToolbarControl
					label={ __( 'Tab Orientation', i18n ) }
					controls={ [
						{
							value: '',
							title: __( 'Horizontal', i18n ),
						},
						{
							value: 'vertical',
							title: __( 'Vertical', i18n ),
						},
					] }
					attribute="tabOrientation"
				/>
				<AdvancedRangeControl
					label={ __( 'Tab Panel Offset', i18n ) }
					min={ 0 }
					sliderMax={ 100 }
					placeholder="16"
					attribute="tabPanelOffset"
					responsive="all"
				/>
				<AdvancedToolbarControl
					label={ __( 'Tab Panel Effect', i18n ) }
					controls={ [
						{
							value: '',
							title: __( 'Fade', i18n ),
						},
						{
							value: 'immediate',
							title: __( 'Immediate', i18n ),
						},
					] }
					attribute="tabPanelEffect"
				/>
			</InspectorLayoutControls>

			{ /* <Columns.InspectorControls /> */ }
			<InspectorLayoutControls>
				<ControlSeparator />
			</InspectorLayoutControls>
			<ContentAlign.InspectorControls />
			{ /* <Alignment.InspectorControls hasColumnJustify={ true } hasRowAlignment={ true } /> */ }
			<BlockDiv.InspectorControls />
			<Advanced.InspectorControls />
			<Transform.InspectorControls />
			<EffectsAnimations.InspectorControls />
			<CustomAttributes.InspectorControls />
			<CustomCSS.InspectorControls mainBlockClass="stk-block-tabs" />
			<Responsive.InspectorControls />
			<ConditionalDisplay.InspectorControls />
		</>
	)
} )

export default compose(
	withBlockWrapperIsHovered,
	withQueryLoopContext,
	withBlockAttributeContext,
	withActiveTab( 'initialTabOpen' ),
	withBlockStyleContext( blockStyles ),
)( Edit )
