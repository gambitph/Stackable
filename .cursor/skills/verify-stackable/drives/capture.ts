import fs from 'fs'
import path from 'path'
import type { Page } from '@playwright/test'

export const COLUMNS_HEX = '#e11d48'
export const COLUMNS_RGB = 'rgb(225, 29, 72)'

export const FRONTEND_VIEWPORTS = {
	desktop: { width: 1280, height: 800 },
	tablet: { width: 800, height: 1024 },
	mobile: { width: 390, height: 844 },
} as const

const LICENSE_ON_PAGE = /sk_[A-Za-z0-9_-]{6,}/

export const assertPageHasNoLicense = async ( page: Page ) => {
	const text = await page.locator( 'body' ).innerText().catch( () => '' )
	if ( LICENSE_ON_PAGE.test( text ) ) {
		throw new Error( 'Refusing to capture a page that shows a license value' )
	}
}

type PaintSnapshot = {
	found: boolean;
	paints: Array<{ className: string; backgroundColor: string }>;
	styleHasHex: boolean;
}

export const readBlockPaints = async ( page: Page, uniqueId: string, hex: string ): Promise<PaintSnapshot> => {
	return page.evaluate( ( { id, needle } ) => {
		const root = document.querySelector( `[data-block-id="${ id }"]` )
		if ( ! root ) {
			return { found: false, paints: [], styleHasHex: false }
		}
		const nodes = [ root, ...root.querySelectorAll( '*' ) ]
		const paints: Array<{ className: string; backgroundColor: string }> = []
		for ( const el of nodes ) {
			const backgroundColor = getComputedStyle( el ).backgroundColor
			if ( ! backgroundColor || backgroundColor === 'rgba(0, 0, 0, 0)' || backgroundColor === 'transparent' ) {
				continue
			}
			paints.push( {
				className: String( el.className || '' ).slice( 0, 160 ),
				backgroundColor,
			} )
		}
		const styleText = Array.from( root.querySelectorAll( 'style' ) )
			.map( style => style.textContent || '' )
			.join( '\n' )
			.toLowerCase()
		return {
			found: true,
			paints: paints.slice( 0, 12 ),
			styleHasHex: styleText.includes( needle.toLowerCase() ),
		}
	}, { id: uniqueId, needle: hex } )
}

export const captureFrontend = async (
	page: Page,
	dir: string,
	uniqueId: string,
	hex: string
) => {
	const css: Record<string, PaintSnapshot> = {}
	for ( const [ name, size ] of Object.entries( FRONTEND_VIEWPORTS ) ) {
		await page.setViewportSize( size )
		await assertPageHasNoLicense( page )
		await page.screenshot( { path: path.join( dir, `frontend-${ name }.png` ) } )
		css[ name ] = await readBlockPaints( page, uniqueId, hex )
	}
	fs.writeFileSync( path.join( dir, 'computed-css.json' ), JSON.stringify( css, null, 2 ) )
	return css
}

export const painted = ( snapshot: PaintSnapshot | undefined, rgb: string ) => {
	if ( ! snapshot?.found ) {
		return false
	}
	return snapshot.paints.some( paint => paint.backgroundColor === rgb )
}
