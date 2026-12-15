<?php
/**
 * Tests for Stackable styles loaded into the editor iframe.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class EditorIframeStylesTest extends Stackable_TestCase {

	public function test_registers_styles_before_enqueueing_editor_iframe_assets() {
		// Production loads frontend-css.php before init.php (plugin.php).
		Functions\when( 'wp_style_add_data' )->justReturn( true );
		Functions\when( 'plugin_dir_path' )->alias( function( $file ) {
			return rtrim( dirname( $file ), '/' ) . '/';
		} );
		$this->require_plugin_file( 'src/frontend-css.php' );
		$this->require_plugin_file( 'src/init.php' );

		$registered_styles = array();
		$inline_styles = array();
		$enqueued_styles = array();
		$style_events = array();
		$actions = array();

		Functions\when( 'add_action' )->alias(
			function( $tag, $callback ) use ( &$actions ) {
				$actions[ $tag ][] = $callback;
				return true;
			}
		);
		Functions\when( 'wp_style_is' )->justReturn( false );
		Functions\when( 'stackable_load_js_translations' )->justReturn( null );

		Functions\when( 'plugins_url' )->alias(
			function( $path ) {
				return 'https://example.com/' . ltrim( $path, '/' );
			}
		);
		Functions\when( 'wp_register_style' )->alias(
			function( $handle ) use ( &$registered_styles, &$style_events ) {
				$registered_styles[] = $handle;
				$style_events[] = 'register:' . $handle;
				return true;
			}
		);
		Functions\when( 'wp_add_inline_style' )->alias(
			function( $handle, $css ) use ( &$inline_styles ) {
				$inline_styles[ $handle ] = $css;
				return true;
			}
		);
		Functions\when( 'wp_enqueue_style' )->alias(
			function( $handle ) use ( &$enqueued_styles, &$style_events ) {
				$enqueued_styles[] = $handle;
				$style_events[] = 'enqueue:' . $handle;
				return true;
			}
		);
		Functions\when( 'wp_enqueue_script' )->justReturn( true );

		add_filter(
			'stackable_block_style_inheritance_inline_styles_nodep',
			function() {
				return '.stk-button{border-radius:9999px;}';
			}
		);

		new Stackable_Init();
		foreach ( $actions['enqueue_block_assets'] as $callback ) {
			call_user_func( $callback );
		}

		$this->assertContains( 'ugb-block-editor-css', $registered_styles );
		$this->assertContains( 'ugb-block-style-inheritance-nodep', $registered_styles );
		$this->assertContains( 'ugb-style-css', $registered_styles );
		$this->assertSame(
			array(
				'ugb-style-css-responsive',
				'ugb-block-editor-css',
				'ugb-block-style-inheritance-nodep',
			),
			$enqueued_styles
		);
		$this->assertLessThan(
			array_search( 'enqueue:ugb-block-style-inheritance-nodep', $style_events, true ),
			array_search( 'enqueue:ugb-style-css-responsive', $style_events, true )
		);
		$this->assertLessThan(
			array_search( 'enqueue:ugb-block-editor-css', $style_events, true ),
			array_search( 'register:ugb-block-editor-css', $style_events, true )
		);
		$this->assertLessThan(
			array_search( 'enqueue:ugb-block-style-inheritance-nodep', $style_events, true ),
			array_search( 'register:ugb-block-style-inheritance-nodep', $style_events, true )
		);
		$this->assertSame(
			'.stk-button{border-radius:9999px;}',
			$inline_styles['ugb-block-style-inheritance-nodep']
		);
	}
}
