
export const STATES = {
	ALL: {
		responsive: true, hover: true, unit: false,
	},
	ALL_UNIT: {
		responsive: true, hover: true, unit: true,
	},
	RESPONSIVE: {
		responsive: true, hover: false, unit: false,
	},
	RESPONSIVE_UNIT: {
		responsive: true, hover: false, unit: true,
	},
	HOVER: {
		responsive: false, hover: true, unit: false,
	},
	HOVER_UNIT: {
		responsive: false, hover: true, unit: true,
	},
}

export const hoverState = {
	normal: '',
	hover: 'Hover',
	'parent-hover': 'ParentHover',
}

export const getDefault = ( defaults, property, device ) => {
	let defaultValue = defaults[ property ]?.[ device ]

	if ( ! defaultValue && device === 'mobile' ) {
		defaultValue = defaults[ property ]?.tablet
	}

	if ( ! defaultValue && ( device === 'mobile' || device === 'tablet' ) ) {
		defaultValue = defaults[ property ]?.desktop
	}

	return defaultValue ?? ''
}

/**
 * True when Design System Button Ghost Border Width is saved. Ghost overlay
 * rules in the shared stylesheet only apply with that body class, so existing
 * ghost buttons stay unchanged until the setting is used.
 *
 * @param {Object} blockLayouts Saved Global Buttons & Icons values.
 * @return {boolean} Whether ghost border width is set.
 */
export const hasGlobalGhostBorderWidth = blockLayouts => {
	const ghostWidth = blockLayouts?.[ 'button-ghost-border-width' ]
	return !! ghostWidth && typeof ghostWidth === 'object' && Object.keys( ghostWidth ).length > 0
}
