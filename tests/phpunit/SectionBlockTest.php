<?php
/**
 * Section block metadata.
 *
 * @package Stackable
 */

class SectionBlockTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();
		$this->require_plugin_file( 'src/stk-block-types.php' );
	}

	public function test_section_block_metadata_is_registered() {
		$blocks = stackable_get_blocks_array();

		$this->assertArrayHasKey( 'stackable/section', $blocks );

		$section = $blocks['stackable/section'];

		$this->assertSame( 'stackable/section', $section['name'] );
		$this->assertSame( 'Section', $section['title'] );
		$this->assertSame( 'Add a section for grouping and styling other blocks.', $section['description'] );
		$this->assertSame( 'stackable', $section['category'] );
		$this->assertSame( '3', $section['api_version'] );
		$this->assertSame(
			array( 'postId', 'postType', 'queryId' ),
			$section['uses_context']
		);
		$this->assertSame(
			array( 'Section', 'Wrapper', 'Layout', 'Group' ),
			$section['keywords']
		);
		$this->assertSame( 'section', $section['stk-type'] );
	}
}
