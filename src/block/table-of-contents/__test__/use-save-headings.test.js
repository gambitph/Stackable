/**
 * External dependencies
 */
import { render } from '@testing-library/react'

/**
 * WordPress dependencies
 */
import { select } from '@wordpress/data'

/**
 * Internal dependencies
 */
import { useSaveHeadings } from '../use-save-headings'

jest.mock( '@wordpress/data', () => {
	const markNotPersistent = jest.fn()
	const getBlock = jest.fn()
	return {
		dispatch: () => ( { __unstableMarkNextChangeAsNotPersistent: markNotPersistent } ),
		select: () => ( { getBlock } ),
	}
} )

const TestBlock = props => {
	useSaveHeadings( props )
	return null
}

const heading = content => ( {
	content, level: 2, anchor: content, clientId: `id-${ content }`, tag: 2,
} )

describe( 'useSaveHeadings', () => {
	beforeEach( () => {
		jest.useFakeTimers( 'modern' )
		select().getBlock.mockReturnValue( { clientId: 'toc' } )
	} )
	afterEach( () => jest.useRealTimers() )

	const renderBlock = ( headings, attributes = { headings: [] } ) => {
		const setAttributes = jest.fn()
		const props = {
			headings, attributes, setAttributes, clientId: 'toc',
		}
		const view = render( <TestBlock { ...props } /> )
		const rerender = ( newHeadings, newAttributes = attributes ) => view.rerender( <TestBlock { ...props } headings={ newHeadings } attributes={ newAttributes } /> )
		return {
			setAttributes, rerender, unmount: view.unmount,
		}
	}

	it( 'saves the headings after a short wait', () => {
		const headings = [ heading( 'a' ) ]
		const { setAttributes } = renderBlock( headings )
		expect( setAttributes ).not.toHaveBeenCalled()
		jest.advanceTimersByTime( 301 )
		expect( setAttributes ).toHaveBeenCalledWith( { headings } )
	} )

	it( 'saves only once, with the newest headings, when they change quickly', () => {
		const { setAttributes, rerender } = renderBlock( [ heading( 'a' ) ] )
		jest.advanceTimersByTime( 100 )
		rerender( [ heading( 'ab' ) ] )
		jest.advanceTimersByTime( 100 )
		const newest = [ heading( 'abc' ) ]
		rerender( newest )
		jest.advanceTimersByTime( 301 )
		expect( setAttributes ).toHaveBeenCalledTimes( 1 )
		expect( setAttributes ).toHaveBeenCalledWith( { headings: newest } )
	} )

	it( 'does not save when the saved headings are already the same', () => {
		const headings = [ heading( 'a' ) ]
		const { setAttributes, rerender } = renderBlock( headings, { headings: [ heading( 'a' ) ] } )
		rerender( [ heading( 'a' ) ] )
		jest.advanceTimersByTime( 1000 )
		expect( setAttributes ).not.toHaveBeenCalled()
	} )

	it( 'compares with the newest saved headings, not the ones from when it started waiting', () => {
		const { setAttributes, rerender } = renderBlock( [ heading( 'a' ) ] )
		// The headings get saved some other way (e.g. by an undo) before the wait ends.
		rerender( [ heading( 'a' ) ], { headings: [ heading( 'a' ) ] } )
		jest.advanceTimersByTime( 1000 )
		expect( setAttributes ).not.toHaveBeenCalled()
	} )

	it( 'saves the waiting headings right away when the block is unmounted but still in the editor', () => {
		const headings = [ heading( 'a' ) ]
		const { setAttributes, unmount } = renderBlock( headings )
		unmount()
		expect( setAttributes ).toHaveBeenCalledWith( { headings } )
	} )

	it( 'does not save when the block was removed', () => {
		select().getBlock.mockReturnValue( null )
		const { setAttributes, unmount } = renderBlock( [ heading( 'a' ) ] )
		unmount()
		jest.advanceTimersByTime( 1000 )
		expect( setAttributes ).not.toHaveBeenCalled()
	} )
} )
