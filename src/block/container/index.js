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
import { ContainerBlockIcon } from '~stackable/icons'

export const settings = {
	...metadata,
	icon: ContainerBlockIcon,
	attributes: schema,
	supports: {
		anchor: true,
		html: false,
		align: true,
		stkAlign: true,
		stkDefaultTab: 'layout',
		spacing: true,
	},
	edit,
	save,
}
