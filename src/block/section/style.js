/**
 * External dependencies
 */
import {
	BlockDiv,
	Alignment,
	Advanced,
	EffectsAnimations,
	ContainerDiv,
	MarginBottom,
	Transform,
} from '~stackable/block-components'
import { BlockStyleGenerator } from '~stackable/components'

const callbacks = {
	marginTop: {
		valuePreCallback: value => value?.top,
	},
	marginRight: {
		valuePreCallback: value => value?.right,
	},
	marginBottom: {
		valuePreCallback: value => value?.bottom,
	},
	marginLeft: {
		valuePreCallback: value => value?.left,
	},
}

const blockStyles = new BlockStyleGenerator( {
	versionAdded: '3.0.0',
	versionDeprecated: '',
} )

// Direct child of this block's unique container, so nested Sections keep their own spacing.
const sectionInnerSelector = '.%s-container > .stk-section-inner'

blockStyles.addBlockStyles( 'containerSpacing', [ {
	selector: sectionInnerSelector,
	styleRule: 'marginTop',
	attrName: 'containerSpacing',
	key: 'containerSpacing-top',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginTop.valuePreCallback,
},
{
	selector: sectionInnerSelector,
	styleRule: 'marginRight',
	attrName: 'containerSpacing',
	key: 'containerSpacing-right',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginRight.valuePreCallback,
},
{
	selector: sectionInnerSelector,
	styleRule: 'marginBottom',
	attrName: 'containerSpacing',
	key: 'containerSpacing-bottom',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginBottom.valuePreCallback,
},
{
	selector: sectionInnerSelector,
	styleRule: 'marginLeft',
	attrName: 'containerSpacing',
	key: 'containerSpacing-left',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginLeft.valuePreCallback,
},
{
	renderIn: 'edit',
	selector: sectionInnerSelector,
	attrName: 'containerSpacing',
	key: 'containerSpacing-top-edit-for-highlight',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginTop.valuePreCallback,
},
{
	renderIn: 'edit',
	selector: sectionInnerSelector,
	attrName: 'containerSpacing',
	key: 'containerSpacing-right-edit-for-highlight',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginRight.valuePreCallback,
},
{
	renderIn: 'edit',
	selector: sectionInnerSelector,
	attrName: 'containerSpacing',
	key: 'containerSpacing-bottom-edit-for-highlight',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginBottom.valuePreCallback,
},
{
	renderIn: 'edit',
	selector: sectionInnerSelector,
	attrName: 'containerSpacing',
	key: 'containerSpacing-left-edit-for-highlight',
	responsive: 'all',
	hasUnits: 'px',
	valuePreCallback: callbacks.marginLeft.valuePreCallback,
},
] )

Alignment.addStyles( blockStyles )
BlockDiv.addStyles( blockStyles )
Advanced.addStyles( blockStyles )
Transform.addStyles( blockStyles )
EffectsAnimations.addStyles( blockStyles )
// Section content is wrapped in .stk-section-inner, so apply vertical alignment
// to that wrapper instead of the default container element.
ContainerDiv.addStyles( blockStyles, {
	sizeVerticalAlignRule: 'justifyContent',
	sizeVerticalAlignSelector: '.%s-container > .stk-section-inner',
	sizeHorizontalAlignRule: 'margin',
} )
MarginBottom.addStyles( blockStyles )

export default blockStyles
