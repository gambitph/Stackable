import Div from '../'
import { useDeviceType } from '~stackable/hooks'
import { render } from '@testing-library/react'

jest.mock( '~stackable/hooks', () => ( { useDeviceType: jest.fn() } ) )

describe( 'Div video background', () => {
	beforeEach( () => {
		useDeviceType.mockReset()
		useDeviceType.mockReturnValue( 'Desktop' )
	} )

	it( 'does not mount the video background when there is no video', () => {
		const { container } = render( <Div backgroundUrl="image.jpg" /> )
		expect( container.querySelector( 'video' ) ).toBeNull()
		expect( useDeviceType ).not.toHaveBeenCalled()
	} )

	it( 'shows the video background when there is a video', () => {
		const { container } = render( <Div backgroundUrl="movie.mp4" /> )
		expect( container.querySelector( 'video' ).getAttribute( 'src' ) ).toBe( 'movie.mp4' )
		// React warns about the <video> playsinline/muted props, this is not related to this test.
		expect( console ).toHaveErrored()
	} )

	it( 'shows the tablet video in the tablet preview', () => {
		useDeviceType.mockReturnValue( 'Tablet' )
		const { container } = render( <Div backgroundUrl="image.jpg" backgroundUrlTablet="tablet.webm" /> )
		expect( container.querySelector( 'video' ).getAttribute( 'src' ) ).toBe( 'tablet.webm' )
		expect( console ).toHaveErrored()
	} )

	it( 'shows nothing in desktop when only the tablet has a video', () => {
		const { container } = render( <Div backgroundUrlTablet="tablet.webm" /> )
		expect( container.querySelector( 'video' ) ).toBeNull()
	} )
} )
