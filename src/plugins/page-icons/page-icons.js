/**
 * Internal dependencies
 */
import './store'
import { parsePageIconSvg } from './util'

/**
 * WordPress dependencies
 */
import { useSelect } from '@wordpress/data'
import { memo, useMemo } from '@wordpress/element'

// Memoized so that registering another icon only parses and renders the new
// symbol, the existing ones are left alone.
const PageIconSymbol = memo( ( { icon, id } ) => {
	const parsed = useMemo( () => parsePageIconSvg( icon ), [ icon ] )

	if ( ! parsed ) {
		return null
	}

	const { attributes, innerHTML } = parsed

	return <symbol id={ id } { ...attributes } dangerouslySetInnerHTML={ { __html: innerHTML } } />
} )

export const PageIcons = () => {
	const pageIcons = useSelect( select => select( 'stackable/page-icons' ).getPageIcons(), [] )

	return (
		<defs>
			{ Array.from( pageIcons ).map( ( [ icon, { id } ] ) => (
				<PageIconSymbol key={ id } icon={ icon } id={ id } />
			) ) }
		</defs>
	)
}
