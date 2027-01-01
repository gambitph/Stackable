/**
 * Frontend carousel dots should mark the current slide with aria-current="true"
 * so screen readers can tell which slide is active (issue #3250).
 */

/**
 * Internal dependencies
 */
import '../frontend-carousel'

const carouselMarkup = () => `
	<div class="stk-block-carousel stk--is-slide">
		<div class="stk-block-carousel__content-wrapper">
			<div class="stk-block-carousel__slider-wrapper">
				<div class="stk-block-carousel__slider" role="list" data-label-slide-of="Slide %%d of %%d" tabindex="0">
					<div class="stk-block-column">Slide 1</div>
					<div class="stk-block-column">Slide 2</div>
					<div class="stk-block-column">Slide 3</div>
				</div>
				<div class="stk-block-carousel__buttons">
					<button class="stk-block-carousel__button stk-block-carousel__button__prev" aria-label="Previous slide"></button>
					<button class="stk-block-carousel__button stk-block-carousel__button__next" aria-label="Next slide"></button>
				</div>
			</div>
			<div class="stk-block-carousel__dots" role="list" data-label="Slide %%d"></div>
		</div>
	</div>
`

const dots = () => [ ...document.querySelectorAll( '.stk-block-carousel__dot' ) ]

const currentDotIndexes = () => dots().reduce( ( indexes, dot, i ) => {
	if ( dot.getAttribute( 'aria-current' ) === 'true' ) {
		indexes.push( i )
	}
	return indexes
}, [] )

describe( 'Carousel dots aria-current', () => {
	let originalGetComputedStyle

	beforeEach( () => {
		document.body.innerHTML = carouselMarkup()
		originalGetComputedStyle = window.getComputedStyle
		window.getComputedStyle = el => {
			const style = originalGetComputedStyle( el )
			return {
				getPropertyValue: name => {
					if ( name === '--slides-to-show' ) {
						return '1'
					}
					return style.getPropertyValue( name )
				},
			}
		}
		window.stackableCarousel.init()
	} )

	afterEach( () => {
		window.getComputedStyle = originalGetComputedStyle
		document.body.innerHTML = ''
	} )

	it( 'marks only the current slide dot with aria-current="true"', () => {
		expect( dots() ).toHaveLength( 3 )
		expect( currentDotIndexes() ).toEqual( [ 0 ] )
		expect( dots()[ 0 ] ).toHaveClass( 'stk-block-carousel__dot--active' )
		expect( dots()[ 1 ].hasAttribute( 'aria-current' ) ).toBe( false )
		expect( dots()[ 2 ].hasAttribute( 'aria-current' ) ).toBe( false )
	} )

	it( 'moves aria-current when the slide changes', () => {
		const el = document.querySelector( '.stk-block-carousel' )
		el.carousel.goToSlide( 2 )

		expect( currentDotIndexes() ).toEqual( [ 1 ] )
		expect( dots()[ 0 ].hasAttribute( 'aria-current' ) ).toBe( false )
		expect( dots()[ 1 ] ).toHaveClass( 'stk-block-carousel__dot--active' )
		expect( dots()[ 0 ] ).not.toHaveClass( 'stk-block-carousel__dot--active' )

		dots()[ 2 ].click()
		expect( currentDotIndexes() ).toEqual( [ 2 ] )
	} )
} )
