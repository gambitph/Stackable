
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
 * Ghost buttons paint their border on ::before. Design System default
 * button-border-style is none, which hides that overlay. Theme style
 * inheritance can also pin --stk-button-ghost-border-width on the
 * button, which beats the Design System :root value. Only emit this
 * when the user set Button Ghost Border Width.
 *
 * Keep in sync with Stackable_Global_Buttons_And_Icons::get_ghost_overlay_border_style_css().
 *
 * @param {Object} blockLayouts Saved Global Buttons & Icons values.
 * @return {string} Overlay CSS, or empty when ghost width is unset.
 */
export const getGhostOverlayBorderStyleCss = blockLayouts => {
	const ghostWidth = blockLayouts?.[ 'button-ghost-border-width' ]
	if ( ! ghostWidth || typeof ghostWidth !== 'object' || Object.keys( ghostWidth ).length === 0 ) {
		return ''
	}

	const ghostButton = ':where(.stk-has-design-system-buttons-and-icons) .stk-block:is(.stk-block-button, .stk-block-icon-button, .stk-block-pagination).is-style-ghost .stk-button'
	return (
		`${ ghostButton }{--stk-button-ghost-border-width:unset;border-width:0;border-style:none}` +
		`${ ghostButton }:hover{--stk-button-ghost-border-width:unset;border-width:0;border-style:none}` +
		`${ ghostButton }::before{border-style:solid}`
	)
}
