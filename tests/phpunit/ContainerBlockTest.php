<?php
/**
 * Container block metadata.
 *
 * @package Stackable
 */

class ContainerBlockTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();
		$this->require_plugin_file( 'src/stk-block-types.php' );
	}

	public function test_container_block_metadata_is_registered() {
		$blocks = stackable_get_blocks_array();

		$this->assertArrayHasKey( 'stackable/container', $blocks );

		$container = $blocks['stackable/container'];

		$this->assertSame( 'stackable/container', $container['name'] );
		$this->assertSame( 'Container', $container['title'] );
		$this->assertSame( 'Add a container for grouping and styling other blocks.', $container['description'] );
		$this->assertSame( 'stackable', $container['category'] );
		$this->assertSame( '3', $container['api_version'] );
		$this->assertSame(
			array( 'postId', 'postType', 'queryId' ),
			$container['uses_context']
		);
		$this->assertSame(
			array( 'Section', 'Wrapper', 'Layout', 'Group' ),
			$container['keywords']
		);
		$this->assertSame( 'section', $container['stk-type'] );
	}
}
