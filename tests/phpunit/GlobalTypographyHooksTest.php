<?php
/**
 * Native-block typography hook is registered only when typography is set.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class GlobalTypographyHooksTest extends Stackable_TestCase {

	/**
	 * Option values returned by get_option() during a test.
	 *
	 * @var array
	 */
	protected $options = array();

	protected function set_up() {
		parent::set_up();
		$this->options = array();
		$GLOBALS['stackable_phpunit_is_frontend'] = false;
		Functions\when( 'get_option' )->alias( function( $name, $default = false ) {
			return array_key_exists( $name, $this->options ) ? $this->options[ $name ] : $default;
		} );
		// Constructor also runs on AJAX so reprinted blocks keep global styles.
		Functions\when( 'wp_doing_ajax' )->justReturn( false );
		$this->require_plugin_file( 'src/global-settings.php' );
	}

	protected function tear_down() {
		unset( $GLOBALS['stackable_phpunit_is_frontend'] );
		parent::tear_down();
	}

	public function test_has_global_typography_is_false_when_unset_or_empty() {
		$settings = new Stackable_Global_Settings();

		$this->assertFalse( $settings->has_global_typography() );

		$this->options['stackable_global_typography'] = array();
		$this->assertFalse( $settings->has_global_typography() );

		$this->options['stackable_global_typography'] = array( 0 => array() );
		$this->assertFalse( $settings->has_global_typography() );

		$this->options['stackable_global_typography'] = array( 0 => array( 'h1' => '', 'p' => null ) );
		$this->assertFalse( $settings->has_global_typography() );
	}

	public function test_has_global_typography_is_true_when_configured() {
		$settings = new Stackable_Global_Settings();
		$this->options['stackable_global_typography'] = array(
			array(
				'h1' => array(
					'fontSize' => '36px',
				),
			),
		);
		$this->assertTrue( $settings->has_global_typography() );
	}

	public function test_render_block_is_not_registered_when_typography_is_empty() {
		$GLOBALS['stackable_phpunit_is_frontend'] = true;
		new Stackable_Global_Settings();
		$this->assertArrayNotHasKey( 'render_block', $this->captured_filters );
	}

	public function test_render_block_is_registered_when_typography_is_configured() {
		$GLOBALS['stackable_phpunit_is_frontend'] = true;
		$this->options['stackable_global_typography'] = array(
			array(
				'h1' => array(
					'fontSize' => '36px',
				),
			),
		);
		new Stackable_Global_Settings();
		$this->assertNotEmpty( $this->captured_filters['render_block'] );
	}

	public function test_render_block_is_not_registered_when_apply_to_is_stackable_only() {
		$GLOBALS['stackable_phpunit_is_frontend'] = true;
		$this->options['stackable_global_typography'] = array(
			array(
				'h1' => array(
					'fontSize' => '36px',
				),
			),
		);
		$this->options['stackable_global_typography_apply_to'] = 'blocks-stackable';
		new Stackable_Global_Settings();
		$this->assertArrayNotHasKey( 'render_block', $this->captured_filters );
	}
}
