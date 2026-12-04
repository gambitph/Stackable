<?php
/**
 * Design System CSS loads on native-only pages when "apply to" includes native blocks.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class DesignSystemCssEnqueueTest extends Stackable_TestCase {

	/**
	 * Option values returned by get_option() during a test.
	 *
	 * @var array
	 */
	protected $options = array();

	/**
	 * Style handles passed to wp_enqueue_style().
	 *
	 * @var array
	 */
	protected $enqueued_styles = array();

	/**
	 * Style handles passed to wp_register_style().
	 *
	 * @var array
	 */
	protected $registered_styles = array();

	protected function set_up() {
		parent::set_up();
		$this->options = array();
		$this->enqueued_styles = array();
		$this->registered_styles = array();
		$GLOBALS['stackable_phpunit_is_frontend'] = true;

		Functions\when( 'is_admin' )->justReturn( false );
		Functions\when( 'get_option' )->alias( function( $name, $default = false ) {
			return array_key_exists( $name, $this->options ) ? $this->options[ $name ] : $default;
		} );
		Functions\when( 'wp_style_is' )->alias( function( $handle, $list = 'enqueued' ) {
			if ( 'registered' === $list ) {
				return in_array( $handle, $this->registered_styles, true );
			}
			return in_array( $handle, $this->enqueued_styles, true );
		} );
		Functions\when( 'wp_register_style' )->alias( function( $handle ) {
			if ( ! in_array( $handle, $this->registered_styles, true ) ) {
				$this->registered_styles[] = $handle;
			}
			return true;
		} );
		Functions\when( 'wp_enqueue_style' )->alias( function( $handle ) {
			if ( ! in_array( $handle, $this->enqueued_styles, true ) ) {
				$this->enqueued_styles[] = $handle;
			}
			return true;
		} );
		Functions\when( 'wp_add_inline_style' )->justReturn( true );
		Functions\when( 'wp_enqueue_script' )->justReturn( true );
		Functions\when( 'wp_register_script' )->justReturn( true );
		Functions\when( 'plugins_url' )->alias( function() {
			$this->fail( 'plugins_url should not run when only Design System CSS is loaded' );
		} );

		$this->require_plugin_file( 'src/init.php' );
		$this->require_plugin_file( 'src/global-settings.php' );

		Stackable_Init::$is_main_script_loaded = false;
		Stackable_Init::$scripts_loaded = array();
	}

	protected function tear_down() {
		Stackable_Init::$is_main_script_loaded = false;
		Stackable_Init::$scripts_loaded = array();
		unset( $GLOBALS['stackable_phpunit_is_frontend'] );
		parent::tear_down();
	}

	/**
	 * A native-only page: no Stackable assets loaded yet, then the Design
	 * System enqueue decision runs.
	 */
	protected function enqueue_design_system_on_native_only_page() {
		$init = new Stackable_Init();
		$init->maybe_enqueue_design_system_for_native();
	}

	public function test_native_only_page_loads_design_system_css_when_apply_to_includes_native() {
		$this->options['stackable_global_typography_apply_to'] = 'blocks-stackable-native';

		$this->enqueue_design_system_on_native_only_page();

		$this->assertContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		$this->assertNotContains( 'ugb-style-css', $this->enqueued_styles );
	}

	public function test_native_only_page_does_not_load_design_system_css_when_apply_to_is_stackable_only() {
		$this->options['stackable_global_typography_apply_to'] = 'blocks-stackable';

		$this->enqueue_design_system_on_native_only_page();

		$this->assertNotContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		$this->assertNotContains( 'ugb-style-css', $this->enqueued_styles );
	}

	public function test_native_only_page_loads_design_system_css_when_apply_to_is_unset() {
		$this->enqueue_design_system_on_native_only_page();

		$this->assertContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		$this->assertNotContains( 'ugb-style-css', $this->enqueued_styles );
	}
}
