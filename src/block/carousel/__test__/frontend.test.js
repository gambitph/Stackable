import '../frontend-carousel'

describe( 'Carousel landmarks', () => {
	afterEach( () => {
		document.body.innerHTML = ''
		delete window.stackableCarouselVars
	} )

	const render = ( attrs = '' ) => {
		document.body.innerHTML = `
			<div class="stk-block-carousel stk--is-fade" ${ attrs }>
				<div class="stk-block-carousel__slider-wrapper">
					<div class="stk-block-carousel__slider" role="list"><div></div><div></div></div>
				</div>
			</div>`
		window.stackableCarousel.init()
		return document.body.firstElementChild
	}

	it( 'names a saved carousel without changing its slide list', () => {
		const carousel = render()
		expect( carousel.getAttribute( 'role' ) ).toBe( 'region' )
		expect( carousel.getAttribute( 'aria-label' ) ).toBe( 'Carousel' )
		expect( carousel.querySelector( '[role="list"]' ).children ).toHaveLength( 2 )
	} )

	it( 'uses the translated name for an unnamed region', () => {
		window.stackableCarouselVars = { label: 'Carrousel' }
		expect( render( 'role="region" aria-label=" "' ).getAttribute( 'aria-label' ) ).toBe( 'Carrousel' )
	} )

	it( 'preserves author-provided names', () => {
		expect( render( 'aria-label="News"' ).getAttribute( 'aria-label' ) ).toBe( 'News' )
		expect( render( 'title="Stories"' ).hasAttribute( 'aria-label' ) ).toBe( false )
		const carousel = render( 'aria-labelledby="heading"' )
		expect( carousel.getAttribute( 'aria-labelledby' ) ).toBe( 'heading' )
		expect( carousel.hasAttribute( 'aria-label' ) ).toBe( false )
	} )

	it( 'respects an explicit custom role', () => {
		const carousel = render( 'role="group"' )
		expect( carousel.getAttribute( 'role' ) ).toBe( 'group' )
		expect( carousel.hasAttribute( 'aria-label' ) ).toBe( false )
	} )
} )
