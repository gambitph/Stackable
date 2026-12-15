<?php
/**
 * Design System CSS loads on native-only pages when "apply to" includes native
 * blocks, but only in the new per-block CSS mode. Legacy frontend CSS loading
 * keeps the old native-only page (no Design System CSS without a Stackable block).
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
		Functions\when( 'wp_dequeue_style' )->alias( function( $handle ) {
			$this->enqueued_styles = array_values( array_diff( $this->enqueued_styles, array( $handle ) ) );
			return true;
		} );
		Functions\when( 'wp_add_inline_style' )->justReturn( true );
		Functions\when( 'wp_enqueue_script' )->justReturn( true );
		Functions\when( 'wp_register_script' )->justReturn( true );
		Functions\when( 'wp_style_add_data' )->justReturn( true );
		Functions\when( 'plugin_dir_path' )->alias( function( $file ) {
			return rtrim( dirname( $file ), '/' ) . '/';
		} );
		Functions\when( 'plugins_url' )->alias( function() {
			$this->fail( 'plugins_url should not run when only Design System CSS is loaded' );
		} );

		$this->require_plugin_file( 'src/frontend-css.php' );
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
	 * New per-block CSS (legacy flag off) and the old one-file bundle.
	 *
	 * @return array
	 */
	public function frontend_css_modes() {
		return array(
			'new per-block CSS' => array( false ),
			'legacy frontend CSS' => array( true ),
		);
	}

	/**
	 * @param bool $legacy Whether stackable_use_legacy_frontend_css is on.
	 */
	protected function set_frontend_css_mode( $legacy ) {
		// Same option plugin.php and maybe_enqueue_design_system_for_native() read.
		$this->options[ Stackable_Frontend_CSS::LEGACY_OPTION ] = $legacy ? '1' : '';
		if ( $legacy ) {
			add_filter( 'stackable_frontend_css_use_big_stylesheet', '__return_true' );
		}
	}

	/**
	 * A native-only page: no Stackable assets loaded yet, then the Design
	 * System enqueue decision runs.
	 */
	protected function enqueue_design_system_on_native_only_page() {
		$init = new Stackable_Init();
		$init->maybe_enqueue_design_system_for_native();
	}

	/**
	 * Spacing & Borders / Buttons & Icons enqueue this when nodep CSS is
	 * built. Native-only pages must not keep it: it depends on ugb-style-css.
	 */
	protected function simulate_design_system_file_enqueue() {
		add_filter( 'stackable_inline_styles_nodep', function( $css ) {
			wp_enqueue_style( 'ugb-style-css-design-system' );
			return $css;
		} );
	}

	protected function assert_block_stylesheet_not_loaded() {
		$this->assertNotContains( 'ugb-style-css', $this->enqueued_styles );
		$this->assertNotContains( 'ugb-style-css-responsive', $this->enqueued_styles );
		$this->assertNotContains( 'ugb-style-css-design-system', $this->enqueued_styles );
	}

	/**
	 * @dataProvider frontend_css_modes
	 */
	public function test_native_only_page_loads_design_system_css_when_apply_to_includes_native( $legacy ) {
		$this->set_frontend_css_mode( $legacy );
		$this->options['stackable_global_typography_apply_to'] = 'blocks-stackable-native';
		$this->simulate_design_system_file_enqueue();

		$this->enqueue_design_system_on_native_only_page();

		$this->assertSame( $legacy, Stackable_Frontend_CSS_Stylesheets::uses_big_stylesheet() );
		if ( $legacy ) {
			$this->assertNotContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		} else {
			$this->assertContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		}
		$this->assert_block_stylesheet_not_loaded();
	}

	/**
	 * @dataProvider frontend_css_modes
	 */
	public function test_native_only_page_does_not_load_design_system_css_when_apply_to_is_stackable_only( $legacy ) {
		$this->set_frontend_css_mode( $legacy );
		$this->options['stackable_global_typography_apply_to'] = 'blocks-stackable';
		$this->simulate_design_system_file_enqueue();

		$this->enqueue_design_system_on_native_only_page();

		$this->assertSame( $legacy, Stackable_Frontend_CSS_Stylesheets::uses_big_stylesheet() );
		$this->assertNotContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		$this->assert_block_stylesheet_not_loaded();
	}

	/**
	 * @dataProvider frontend_css_modes
	 */
	public function test_native_only_page_loads_design_system_css_when_apply_to_is_unset( $legacy ) {
		$this->set_frontend_css_mode( $legacy );
		$this->simulate_design_system_file_enqueue();

		$this->enqueue_design_system_on_native_only_page();

		$this->assertSame( $legacy, Stackable_Frontend_CSS_Stylesheets::uses_big_stylesheet() );
		if ( $legacy ) {
			$this->assertNotContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		} else {
			$this->assertContains( 'ugb-style-css-nodep', $this->enqueued_styles );
		}
		$this->assert_block_stylesheet_not_loaded();
	}
}
