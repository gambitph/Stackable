describe( 'injected block loader', () => {
	let observerCallback
	let idleCallback
	let originalMutationObserver
	let originalRequestIdleCallback

	beforeEach( () => {
		document.head.innerHTML = ''
		document.body.innerHTML = ''

		originalMutationObserver = window.MutationObserver
		originalRequestIdleCallback = window.requestIdleCallback

		window.MutationObserver = jest.fn( callback => {
			observerCallback = callback

			return {
				observe: jest.fn(),
			}
		} )

		window.requestIdleCallback = jest.fn( callback => {
			idleCallback = callback
		} )

		global.__STK_CONFIG__ = {
			distUrl: '/plugins/stackable/dist/',
			version: '1.0.0',
			sharedFiles: [ 'frontend_core.css' ],
			colorSchemesFile: '',
			schemeSelectors: '.stk--has-scheme',
			premiumBlocks: [],
			blocksWithoutCss: [],
		}

		jest.resetModules()
		require( '../injected-loader' )
	} )

	afterEach( () => {
		window.MutationObserver = originalMutationObserver

		if ( originalRequestIdleCallback ) {
			window.requestIdleCallback = originalRequestIdleCallback
		} else {
			delete window.requestIdleCallback
		}

		delete global.__STK_CONFIG__
	} )

	it( 'loads CSS when multiple newly inserted blocks share the same unique class', () => {
		const container = document.createElement( 'div' )

		container.innerHTML = `
			<h2 class="wp-block-stackable-heading stk-1234abc">
				Heading 1
			</h2>
			<h2 class="wp-block-stackable-heading stk-1234abc">
				Heading 2
			</h2>
		`

		document.body.appendChild( container )

		observerCallback( [
			{
				addedNodes: [ container ],
			},
		] )

		idleCallback()

		const headingStylesheets = Array.from(
			document.querySelectorAll( 'link[rel="stylesheet"]' )
		).filter( link => link.href.includes( 'blocks/heading.css' ) )

		expect( headingStylesheets ).toHaveLength( 1 )
		expect( headingStylesheets[ 0 ].getAttribute( 'href' ) ).toBe(
			'/plugins/stackable/dist/blocks/heading.css?ver=1.0.0'
		)
	} )
} )
