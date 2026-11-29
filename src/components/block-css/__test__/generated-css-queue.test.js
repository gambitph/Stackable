import { scheduleGeneratedCss } from '../generated-css-queue'

// A small fake of a data registry that records when batches start and end.
const createRegistry = () => {
	const calls = []
	return {
		calls,
		batch: callback => {
			calls.push( 'batch start' )
			callback()
			calls.push( 'batch end' )
		},
	}
}

describe( 'scheduleGeneratedCss', () => {
	let frames
	beforeEach( () => {
		frames = []
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( cb => frames.push( cb ) )
	} )
	afterEach( () => window.requestAnimationFrame.mockRestore() )

	it( 'runs the saves of all scheduled blocks in one batch on the next frame', () => {
		const registry = createRegistry()
		const saveA = jest.fn( () => registry.calls.push( 'save a' ) )
		scheduleGeneratedCss( registry, 'a', saveA )
		scheduleGeneratedCss( registry, 'b', () => registry.calls.push( 'save b' ) )
		expect( saveA ).not.toHaveBeenCalled()
		expect( frames.length ).toBe( 1 )

		frames[ 0 ]()
		expect( registry.calls ).toEqual( [ 'batch start', 'save a', 'save b', 'batch end' ] )
	} )

	it( 'runs only the newest save when a block is scheduled twice', () => {
		const registry = createRegistry()
		const oldSave = jest.fn()
		const newSave = jest.fn()
		scheduleGeneratedCss( registry, 'a', oldSave )
		scheduleGeneratedCss( registry, 'a', newSave )
		frames[ 0 ]()
		expect( oldSave ).not.toHaveBeenCalled()
		expect( newSave ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'does not run a save that was cancelled (e.g. the block was removed)', () => {
		const registry = createRegistry()
		const save = jest.fn()
		const cancel = scheduleGeneratedCss( registry, 'a', save )
		cancel()
		frames[ 0 ]()
		expect( save ).not.toHaveBeenCalled()
	} )

	it( 'a stale cancel does not remove a newer save of the same block', () => {
		const registry = createRegistry()
		const cancelOld = scheduleGeneratedCss( registry, 'a', jest.fn() )
		const newSave = jest.fn()
		scheduleGeneratedCss( registry, 'a', newSave )
		cancelOld()
		frames[ 0 ]()
		expect( newSave ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'keeps the saves of each block editor (registry) separate', () => {
		const editor = createRegistry()
		const preview = createRegistry()
		scheduleGeneratedCss( editor, 'a', () => editor.calls.push( 'save a' ) )
		scheduleGeneratedCss( preview, 'b', () => preview.calls.push( 'save b' ) )
		expect( frames.length ).toBe( 2 )
		frames.forEach( frame => frame() )
		expect( editor.calls ).toEqual( [ 'batch start', 'save a', 'batch end' ] )
		expect( preview.calls ).toEqual( [ 'batch start', 'save b', 'batch end' ] )
	} )

	it( 'starts a new frame for saves scheduled after a frame ran', () => {
		const registry = createRegistry()
		scheduleGeneratedCss( registry, 'a', jest.fn() )
		frames[ 0 ]()
		const save = jest.fn()
		scheduleGeneratedCss( registry, 'a', save )
		expect( frames.length ).toBe( 2 )
		frames[ 1 ]()
		expect( save ).toHaveBeenCalledTimes( 1 )
	} )
} )
