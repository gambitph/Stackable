/**
 * Internal dependencies
 */
import { getPageIconId } from './util'

/**
 * WordPress dependencies
 */
import { register, createReduxStore } from '@wordpress/data'

const PAGE_ICONS = new Map()

// Include all the stored state.
const DEFAULT_STATE = PAGE_ICONS

const STORE_ACTIONS = {
	addPageIcon: icon => ( {
		type: 'ADD_PAGE_ICON',
		icon,
		iconId: getPageIconId( icon ),
	} ),
	removePageIcon: icon => ( {
		type: 'REMOVE_PAGE_ICON',
		icon,
	} ),
}

const STORE_SELECTORS = {
	getPageIcons: pageIcons => pageIcons,
}

const STORE_REDUCER = ( state = DEFAULT_STATE, action ) => {
	switch ( action.type ) {
		case 'ADD_PAGE_ICON': {
			const newState = new Map( state )
			newState.set( action.icon, {
				id: action.iconId,
				count: ( state.get( action.icon )?.count ?? 0 ) + 1,
			} )
			return newState
		}
		case 'REMOVE_PAGE_ICON': {
			if ( state.has( action.icon ) ) {
				const newState = new Map( state )
				const count = state.get( action.icon ).count - 1

				if ( count < 1 ) {
					newState.delete( action.icon )
					return newState
				}

				newState.set( action.icon, { id: state.get( action.icon ).id, count } )
				return newState
			}

			return state
		}
		default: {
			return state
		}
	}
}

register( createReduxStore( 'stackable/page-icons', {
	reducer: STORE_REDUCER,
	actions: STORE_ACTIONS,
	selectors: STORE_SELECTORS,
} ) )

