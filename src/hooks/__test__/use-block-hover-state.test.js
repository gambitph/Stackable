/**
 * The hover state store is updated again on every edit inside the selected
 * block's parent. An update that finds the same blocks must keep the old
 * state, so the editor doesn't re-render blocks for nothing.
 */
import {
	dispatch, select, subscribe,
} from '@wordpress/data'
import '../use-block-hover-state'

const makeEditorDom = () => {
	const editorDom = document.createElement( 'div' )
	editorDom.innerHTML = `
		<div data-block="parent" class="stk-hover-parent">
			<div data-block="child"></div>
		</div>
	`
	return editorDom
}

describe( 'stackable/hover-state store', () => {
	it( 'keeps the same state when an update changes nothing', () => {
		const editorDom = makeEditorDom()
		dispatch( 'stackable/hover-state' ).updateSelectedBlock( 'child', editorDom )
		expect( select( 'stackable/hover-state' ).getSelectedParentHoverBlock() ).toBe( 'parent' )

		const listener = jest.fn()
		const unsubscribe = subscribe( listener, 'stackable/hover-state' )
		dispatch( 'stackable/hover-state' ).updateSelectedBlock( 'child', editorDom )
		expect( listener ).not.toHaveBeenCalled()

		// A real change still updates the store.
		editorDom.querySelector( '[data-block="parent"]' ).insertAdjacentHTML( 'beforeend', '<div data-block="new-child"></div>' )
		dispatch( 'stackable/hover-state' ).updateSelectedBlock( 'child', editorDom )
		expect( listener ).toHaveBeenCalled()
		expect( select( 'stackable/hover-state' ).getSelectedParentHoverBlockChildren() ).toEqual( [ 'child', 'new-child' ] )
		unsubscribe()
	} )
} )
