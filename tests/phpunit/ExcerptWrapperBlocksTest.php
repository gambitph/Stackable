<?php
/**
 * Automatic excerpts walk wrapper blocks listed on excerpt_allowed_wrapper_blocks.
 *
 * @package Stackable
 */

class ExcerptWrapperBlocksTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();
		$this->require_plugin_file( 'src/blocks.php' );
	}

	public function test_section_is_an_allowed_excerpt_wrapper() {
		$allowed = stackable_add_excerpt_wrapper_blocks( array() );
		$this->assertContains( 'stackable/columns', $allowed );
		$this->assertContains( 'stackable/section', $allowed );
	}
}
