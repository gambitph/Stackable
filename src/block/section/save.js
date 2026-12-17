/**
 * External dependencies
 */
import { i18n, version as VERSION } from 'stackable'
import { withVersion } from '~stackable/higher-order'
import classnames from 'classnames'
import {
	BlockDiv,
	ContainerDiv,
	BlockLink,
	getAlignmentClasses,
	getContentAlignmentClasses,
	CustomCSS,
	getResponsiveClasses,
} from '~stackable/block-components'

/**
 * WordPress dependencies
 */
import { InnerBlocks } from '@wordpress/block-editor'
import { compose } from '@wordpress/compose'
import { __ } from '@wordpress/i18n'

export const Save = props => {
	const {
		attributes,
		className,
	} = props

	const blockAlignmentClass = getAlignmentClasses( attributes )
	const responsiveClass = getResponsiveClasses( attributes )

	const blockClassNames = classnames( [
		className,
		'stk-block-section',
		responsiveClass,
	] )

	const contentClassNames = classnames( [
		'stk-inner-blocks',
		blockAlignmentClass,
		`stk-${ attributes.uniqueId }-inner-blocks`,
		{ 'stk--align-last-block-to-bottom': attributes.alignLastBlockToBottom },
	], getContentAlignmentClasses( attributes ) )

	return (
		<BlockDiv.Content
			className={ blockClassNames }
			attributes={ attributes }
			version={ props.version }
			data-v={ props.attributes.version }
		>
			{ attributes.generatedCss && <style>{ attributes.generatedCss }</style> }
			<CustomCSS.Content attributes={ attributes } />
			<ContainerDiv.Content
				className="stk-block-content"
				attributes={ attributes }
			>
				<div className={ classnames( contentClassNames, 'stk-section-inner' ) }>
					<InnerBlocks.Content />
				</div>
				<BlockLink.Content
					attributes={ attributes }
					isHidden={ false }
					ariaLabel={ attributes.blockLinkTitle || __( 'Open section link', i18n ) }
				/>
			</ContainerDiv.Content>
		</BlockDiv.Content>
	)
}

export default compose(
	withVersion( VERSION )
)( Save )
