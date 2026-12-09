import { sideloadImages } from '../sideload-images'

describe( 'sideloadImages', () => {
	it( 'replaces every attribute with its sideloaded value', async () => {
		const attributes = { imageUrl: 'a.jpg', title: 'Hello' }
		const inner = { imageUrl: 'b.jpg' }
		await sideloadImages( [ [ attributes, 'imageUrl' ], [ attributes, 'title' ], [ inner, 'imageUrl' ] ], async value => value.endsWith( '.jpg' ) ? 'new-' + value : value )
		expect( attributes ).toEqual( { imageUrl: 'new-a.jpg', title: 'Hello' } )
		expect( inner ).toEqual( { imageUrl: 'new-b.jpg' } )
	} )

	it( 'requests the same URL only once', async () => {
		const sideload = jest.fn( async value => 'new-' + value )
		const first = { imageUrl: 'a.jpg' }
		const second = { backgroundUrl: 'a.jpg' }
		await sideloadImages( [ [ first, 'imageUrl' ], [ second, 'backgroundUrl' ] ], sideload )
		expect( sideload ).toHaveBeenCalledTimes( 1 )
		expect( second.backgroundUrl ).toBe( 'new-a.jpg' )
	} )

	it( 'starts all the requests without waiting for the previous one', async () => {
		const started = []
		let finish
		const done = new Promise( resolve => {
			finish = resolve
		} )
		const sideload = value => {
			started.push( value )
			return done.then( () => value )
		}
		const promise = sideloadImages( [ [ { a: 'a.jpg' }, 'a' ], [ { b: 'b.jpg' }, 'b' ] ], sideload )
		expect( started ).toEqual( [ 'a.jpg', 'b.jpg' ] )
		finish()
		await promise
	} )

	it( 'waits for an earlier request with a similar file name, so the server can reuse that image', async () => {
		const started = []
		let finishFirst
		const firstDone = new Promise( resolve => {
			finishFirst = resolve
		} )
		const sideload = value => {
			started.push( value )
			return value === 'https://cdn.com/a/hero-bg.jpg' ? firstDone.then( () => 'new-hero-bg.jpg' ) : Promise.resolve( 'new-' + value )
		}
		const first = { url: 'https://cdn.com/a/hero-bg.jpg' }
		const sameName = { url: 'https://cdn.com/b/Hero-BG.jpg' }
		const partOfName = { url: 'https://cdn.com/c/bg.jpg' }
		const other = { url: 'https://cdn.com/c/team.jpg' }
		const text = { title: 'Hello' }
		const empty = { title: '' }
		const promise = sideloadImages( [ [ first, 'url' ], [ sameName, 'url' ], [ partOfName, 'url' ], [ empty, 'title' ], [ other, 'url' ], [ text, 'title' ] ], sideload )
		await Promise.resolve()
		// Text and other file names don't wait.
		expect( started ).toEqual( [ 'https://cdn.com/a/hero-bg.jpg', '', 'https://cdn.com/c/team.jpg', 'Hello' ] )
		finishFirst()
		await promise
		expect( started.slice( 4 ) ).toEqual( [ 'https://cdn.com/b/Hero-BG.jpg', 'https://cdn.com/c/bg.jpg' ] )
		expect( first.url ).toBe( 'new-hero-bg.jpg' )
		expect( other.url ).toBe( 'new-https://cdn.com/c/team.jpg' )
	} )

	it( 'handles URLs that match inherited object property names', async () => {
		const attributes = {
			first: 'constructor',
			second: 'toString',
			third: '__proto__',
		}

		const sideload = jest.fn( async value => 'new-' + value )

		await sideloadImages(
			[
				[ attributes, 'first' ],
				[ attributes, 'second' ],
				[ attributes, 'third' ],
			],
			sideload
		)

		expect( sideload ).toHaveBeenCalledTimes( 3 )
		expect( attributes ).toEqual( {
			first: 'new-constructor',
			second: 'new-toString',
			third: 'new-__proto__',
		} )
	} )
} )
