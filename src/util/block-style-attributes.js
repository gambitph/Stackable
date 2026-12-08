/**
 * Which block attributes a Global Block Style leaves alone (the block's own
 * content, such as its text or image), and the default value of every
 * other attribute.
 *
 * This file only imports lodash, so it is cheap to import on its own.
 */
import { cloneDeep } from 'lodash'

export const STACKABLE_FILTERS = {
	'stackable/card-group': [],
	'stackable/card': [ 'imageUrl', 'imageId', 'imageAlt' ],
	'stackable/button-group': [],
	'stackable/button': [ 'text', 'icon', 'linkHasLink', 'linkUrl', 'linkNewTab', 'linkRel', 'linkHasTitle', 'linkTitle', 'linkCustomAttributes' ],
	'stackable/text': [ 'text' ],
	'stackable/subtitle': [ 'text' ],
	'stackable/heading': [ 'text' ],
	'stackable/number-box': [ 'text' ],
	'stackable/image': [ 'imageUrl', 'imageId', 'imageAlt' ],
	'stackable/icon': [ 'icon' ],
	'stackable/icon-button': [ 'icon', 'linkHasLink', 'linkUrl', 'linkNewTab', 'linkRel', 'linkHasTitle', 'linkTitle', 'linkCustomAttributes' ],
	'stackable/icon-list': [ 'icon', 'text' ],
	'stackable/icon-list-item': [ 'text' ],
	'stackable/progress-bar': [ 'text', 'progressValue', 'progressValuePrefix', 'progressValueSuffix', 'progressInnerText', 'progressMax' ],
	'stackable/progress-circle': [ 'progressValue', 'progressValuePrefix', 'progressValueSuffix', 'progressMax' ],
	'stackable/countdown': [ 'countdownType', 'date', 'restartInterval', 'actionOnExpiration', 'timezone', 'dayText', 'hourText', 'minuteText', 'secondText', 'daysLeft', 'hoursLeft', 'minutesLeft', 'secondsLeft', 'messageText' ],
	'stackable/tab-labels': [ 'tabLabels' ],
	'stackable/timeline': [ 'text' ],
}

const BLOCK_STYLES_FILTER = {
	'stackable/column': [ 'columnWidth', 'columnAdjacentCount' ],
	'stackable/table-of-contents': [ 'text', 'headings' ],
	'stackable/icon-list-item': [ 'parentUniqueId' ],
}

export const getBlockStyleAttributesFilter = ( blockName, additionalFilters = [] ) => {
	return [
		'uniqueId',
		'anchor',
		...( STACKABLE_FILTERS[ blockName ] || [] ),
		...( BLOCK_STYLES_FILTER[ blockName ] || [] ),
		...additionalFilters,
	]
}

// Filter out specified attributes from the block attributes
export const getFilteredAttributes = ( attributes, filter ) => {
	const filteredAttributes = {}

	const blockAttrs = cloneDeep( attributes )

	filter.forEach( attr => {
		if ( attr in blockAttrs ) {
			delete blockAttrs[ attr ]
		}
	} )

	Object.entries( blockAttrs ).forEach( ( [ key, value ] ) => {
		if ( value && typeof value === 'object' && 'default' in value ) {
			filteredAttributes[ key ] = value.default
		} else {
			filteredAttributes[ key ] = undefined
		}
	} )

	return filteredAttributes
}
