import { flushGeneratedCss, scheduleGeneratedCss } from '../generated-css-queue'
import { addFilter } from '@wordpress/hooks'
import { dispatch, select } from '@wordpress/data'

jest.mock( '@wordpress/hooks', () => ( { addFilter: jest.fn() } ) )
jest.mock( '@wordpress/blocks', () => ( { serialize: blocks => blocks.join( '|' ) } ) )
jest.mock( '@wordpress/data', () => {
	const editPost = jest.fn()
	return {
		select: jest.fn(),
		dispatch: () => ( { editPost } ),
	}
} )

// The editor.preSavePost filter added by the module (captured when it loaded).
const preSavePost = addFilter.mock.calls.find( call => call[ 0 ] === 'editor.preSavePost' )[ 2 ]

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
	let timeouts
	let microtasks
	beforeEach( () => {
		frames = []
		timeouts = []
		microtasks = []
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( cb => frames.push( cb ) )
		jest.spyOn( window, 'setTimeout' ).mockImplementation( cb => timeouts.push( cb ) )
		window.queueMicrotask = jest.fn( cb => microtasks.push( cb ) )
	} )
	afterEach( () => {
		window.requestAnimationFrame.mockRestore()
		window.setTimeout.mockRestore()
		// Don't leak waiting saves into the next test.
		flushGeneratedCss()
	} )

	// Runs a requested frame, then the task that runs after it is drawn.
	const drawFrame = index => {
		frames[ index ]()
		timeouts.splice( 0 ).forEach( timeout => timeout() )
	}

	it( 'runs the saves of all scheduled blocks in one batch after the next frame is drawn', () => {
		const registry = createRegistry()
		const saveA = jest.fn( () => registry.calls.push( 'save a' ) )
		scheduleGeneratedCss( registry, 'a', saveA )
		scheduleGeneratedCss( registry, 'b', () => registry.calls.push( 'save b' ) )
		expect( saveA ).not.toHaveBeenCalled()
		expect( frames.length ).toBe( 1 )

		// Not while the frame is being prepared, so the new blocks show up first.
		frames[ 0 ]()
		expect( saveA ).not.toHaveBeenCalled()

		// Right after the frame is drawn.
		timeouts[ 0 ]()
		expect( registry.calls ).toEqual( [ 'batch start', 'save a', 'save b', 'batch end' ] )
	} )

	it( 'runs only the newest save when a block is scheduled twice', () => {
		const registry = createRegistry()
		const oldSave = jest.fn()
		const newSave = jest.fn()
		scheduleGeneratedCss( registry, 'a', oldSave )
		scheduleGeneratedCss( registry, 'a', newSave )
		drawFrame( 0 )
		expect( oldSave ).not.toHaveBeenCalled()
		expect( newSave ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'does not run a save that was cancelled (e.g. the block was removed)', () => {
		const registry = createRegistry()
		const save = jest.fn()
		const cancel = scheduleGeneratedCss( registry, 'a', save )
		cancel()
		drawFrame( 0 )
		expect( save ).not.toHaveBeenCalled()
	} )

	it( 'a stale cancel does not remove a newer save of the same block', () => {
		const registry = createRegistry()
		const cancelOld = scheduleGeneratedCss( registry, 'a', jest.fn() )
		const newSave = jest.fn()
		scheduleGeneratedCss( registry, 'a', newSave )
		cancelOld()
		drawFrame( 0 )
		expect( newSave ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'keeps the saves of each block editor (registry) separate', () => {
		const editor = createRegistry()
		const preview = createRegistry()
		scheduleGeneratedCss( editor, 'a', () => editor.calls.push( 'save a' ) )
		scheduleGeneratedCss( preview, 'b', () => preview.calls.push( 'save b' ) )
		expect( frames.length ).toBe( 2 )
		frames.forEach( ( frame, index ) => drawFrame( index ) )
		expect( editor.calls ).toEqual( [ 'batch start', 'save a', 'batch end' ] )
		expect( preview.calls ).toEqual( [ 'batch start', 'save b', 'batch end' ] )
	} )

	it( 'starts a new frame for saves scheduled after a frame ran', () => {
		const registry = createRegistry()
		scheduleGeneratedCss( registry, 'a', jest.fn() )
		drawFrame( 0 )
		const save = jest.fn()
		scheduleGeneratedCss( registry, 'a', save )
		expect( frames.length ).toBe( 2 )
		drawFrame( 1 )
		expect( save ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'runs a save right after the current code (not after the next frame) when it is soon', () => {
		const registry = createRegistry()
		const waiting = jest.fn()
		const save = jest.fn()
		scheduleGeneratedCss( registry, 'a', waiting )
		scheduleGeneratedCss( registry, 'b', save, { soon: true } )
		expect( save ).not.toHaveBeenCalled()

		// The other waiting block saves in the same batch.
		microtasks[ 0 ]()
		expect( save ).toHaveBeenCalledTimes( 1 )
		expect( waiting ).toHaveBeenCalledTimes( 1 )

		// The frame that was requested earlier has nothing left to do.
		drawFrame( 0 )
		expect( save ).toHaveBeenCalledTimes( 1 )
	} )

	it( 'flushGeneratedCss runs every waiting save now', () => {
		const editor = createRegistry()
		const preview = createRegistry()
		const saveA = jest.fn()
		const saveB = jest.fn()
		scheduleGeneratedCss( editor, 'a', saveA )
		scheduleGeneratedCss( preview, 'b', saveB )
		expect( flushGeneratedCss() ).toBe( true )
		expect( saveA ).toHaveBeenCalledTimes( 1 )
		expect( saveB ).toHaveBeenCalledTimes( 1 )
		expect( flushGeneratedCss() ).toBe( false )
	} )

	it( 'does not let a stale frame flush a newer batch', () => {
		const registry = createRegistry()
		const saveA = jest.fn()
		const saveB = jest.fn()

		// Schedule Batch A and flush it through the soon microtask.
		scheduleGeneratedCss( registry, 'a', saveA, { soon: true } )

		expect( frames.length ).toBe( 1 )

		microtasks[ 0 ]()

		expect( saveA ).toHaveBeenCalledTimes( 1 )

		// Schedule Batch B before Batch A's frame timeout executes.
		scheduleGeneratedCss( registry, 'b', saveB )

		expect( frames.length ).toBe( 2 )
		expect( saveB ).not.toHaveBeenCalled()

		// Execute Batch A's stale frame callback and its timeout.
		frames[ 0 ]()
		timeouts[ 0 ]()

		// The stale callback must not flush Batch B.
		expect( saveB ).not.toHaveBeenCalled()

		// Batch B should execute only after its own frame is drawn.
		frames[ 1 ]()
		timeouts[ 1 ]()

		expect( saveB ).toHaveBeenCalledTimes( 1 )
	} )
} )

describe( 'editor.preSavePost filter', () => {
	beforeEach( () => {
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( () => {} )
		dispatch().editPost.mockClear()
	} )
	afterEach( () => window.requestAnimationFrame.mockRestore() )

	it( 'leaves the post save alone when no CSS save is waiting', async () => {
		const edits = { content: 'old' }
		expect( await preSavePost( edits ) ).toBe( edits )
		expect( dispatch().editPost ).not.toHaveBeenCalled()
	} )

	it( 'saves the waiting CSS and saves the HTML built after it', async () => {
		let blocks = [ 'old css' ]
		select.mockReturnValue( { getEditorBlocks: () => blocks } )
		const registry = createRegistry()
		scheduleGeneratedCss( registry, 'a', () => {
			blocks = [ 'new css' ]
		} )

		const edits = await preSavePost( { title: 'Post', content: 'old css' } )
		expect( edits ).toEqual( { title: 'Post', content: 'new css' } )
		expect( dispatch().editPost ).toHaveBeenCalledWith( { content: 'new css' }, { undoIgnore: true } )
	} )
} )

