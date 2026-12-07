/**
 * Computes a block's saved CSS (`generatedCss`) without drawing the block.
 *
 * Normally a block writes its own CSS from an effect after it is drawn in the
 * editor. The style guide, and tools that create blocks in code (for example
 * the MCP editor build in Premium), need the CSS right away, so this runs the
 * block's style generator directly. Shared here so no one keeps a copy.
 */
import { blockStyleGenerators } from './block-style-generators'
import { CssSaveCompiler } from '../../components/block-css'
import { createUniqueClass } from '~stackable/util'
import { version as VERSION } from 'stackable'

/**
 * Fills in `uniqueId` (when missing) and `generatedCss` on each block.
 *
 * @param {Array} blocks Blocks from createBlock() or the block editor store.
 * @param {boolean} generateForInnerBlocks Also do the inner blocks.
 *
 * @return {Array} The same blocks, changed in place.
 */
export const getGeneratedCss = ( blocks, generateForInnerBlocks = false ) => {
	const list = Array.isArray( blocks ) ? blocks : []
	return list.map( block => {
		if ( ! block.attributes.uniqueId ) {
			block.attributes.uniqueId = createUniqueClass( block.clientId )
		}

		const blockStyleGenerator = blockStyleGenerators[ block.name ]
		const attrNamesWithValues = blockStyleGenerator.getAttributesWithValues( block.attributes )
		const blockStyleDefs = blockStyleGenerator.getBlockStyles( attrNamesWithValues )

		const cssCompiler = new CssSaveCompiler()
		const saveCss = blockStyleGenerator.generateBlockStylesForSave(
			cssCompiler,
			block.attributes,
			blockStyleDefs,
			{
				version: VERSION,
			}
		)

		block.attributes.generatedCss = saveCss

		if ( generateForInnerBlocks && Array.isArray( block.innerBlocks ) ) {
			block.innerBlocks = getGeneratedCss( block.innerBlocks, generateForInnerBlocks )
		}

		return block
	} )
}
