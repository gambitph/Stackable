/**
 * Internal dependencies
 */
import metadata from './block.json'
import edit from './edit'
import save from './save'
import schema from './schema'

/**
 * External dependencies
 */
import { SectionBlockIcon } from '~stackable/icons'

export const settings = {
	...metadata,
	icon: SectionBlockIcon,
	attributes: schema,
	supports: {
		anchor: true,
		html: false,
		align: [ 'center', 'wide', 'full' ],
		stkAlign: true,
		stkDefaultTab: 'layout',
		spacing: true,
	},
	edit,
	save,
}
