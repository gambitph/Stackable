/**
 * WordPress dependencies
 */
import {
	createReduxStore, register, select, subscribe,
} from '@wordpress/data'
import { useEffect, useState } from '@wordpress/element'

// Reads the editor's preview device type: Desktop, Tablet or Mobile.
const getEditorDeviceType = () => {
	const deviceType = select( 'core/editor' )?.getDeviceType?.() ||
		select( 'core/edit-site' )?.__experimentalGetPreviewDeviceType?.() ||
		select( 'core/edit-post' )?.__experimentalGetPreviewDeviceType?.() ||
		select( 'stackable/device-type' ).getDeviceType()

	return deviceType || ''
}

// Many components in every block need the device type. If each one watched
// the editor stores itself, each would re-check on every change in the
// editor (like each typed letter). Instead, one shared watcher checks once
// per change, and tells the components only when the device type changes.
const deviceTypeListeners = new Set()
let lastDeviceType = ''
let unsubscribeFromStores = null

const subscribeToDeviceType = listener => {
	if ( ! deviceTypeListeners.size ) {
		lastDeviceType = getEditorDeviceType()
		unsubscribeFromStores = subscribe( () => {
			const deviceType = getEditorDeviceType()
			if ( deviceType !== lastDeviceType ) {
				lastDeviceType = deviceType
				deviceTypeListeners.forEach( notify => notify() )
			}
		} )
	}
	deviceTypeListeners.add( listener )

	return () => {
		deviceTypeListeners.delete( listener )
		if ( ! deviceTypeListeners.size ) {
			unsubscribeFromStores()
		}
	}
}

export const useDeviceType = () => {
	const [ deviceType, setDeviceType ] = useState( getEditorDeviceType )

	useEffect( () => {
		const update = () => setDeviceType( getEditorDeviceType() )
		// The device type may have changed between the render and now.
		update()
		return subscribeToDeviceType( update )
	}, [] )

	return deviceType
}

/**
 * Internal store for the device type just in case the editor doesn't have one.
 */
const STORE_ACTIONS = {
	setDeviceType: deviceType => {
		return { type: 'UPDATE_DEVICE_TYPE', deviceType }
	},
}

const STORE_SELECTORS = {
	getDeviceType: state => state,
}

const STORE_REDUCER = ( state = 'Desktop', action ) => {
	switch ( action.type ) {
		case 'UPDATE_DEVICE_TYPE': {
			return action.deviceType
		}
	}
	return state
}

register( createReduxStore( 'stackable/device-type', {
	reducer: STORE_REDUCER,
	actions: STORE_ACTIONS,
	selectors: STORE_SELECTORS,
} ) )
