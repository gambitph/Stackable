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

	public function test_generate_typography_styles_does_not_duplicate_line_height_units() {
		$settings = new Stackable_Global_Settings();

		$css = $settings->generate_typography_styles(
			'.example',
			array(
				'lineHeight' => '1.5em',
				'lineHeightUnit' => 'em',
				'tabletLineHeight' => '24px',
				'tabletLineHeightUnit' => 'px',
				'mobileLineHeight' => '2rem',
				'mobileLineHeightUnit' => 'rem',
			)
		);

		$this->assertStringContainsString( 'line-height: 1.5em;', $css );
		$this->assertStringContainsString( 'line-height: 24px;', $css );
		$this->assertStringContainsString( 'line-height: 2rem;', $css );
	}

	public function test_generate_typography_styles_preserves_unitless_and_functional_line_height_values() {
		$settings = new Stackable_Global_Settings();

		$css = $settings->generate_typography_styles(
			'.example',
			array(
				'lineHeight' => 'normal',
				'tabletLineHeight' => 'var(--line-height)',
				'mobileLineHeight' => 'calc(1em + 2px)',
			)
		);

		$this->assertStringContainsString( 'line-height: normal;', $css );
		$this->assertStringContainsString( 'line-height: var(--line-height);', $css );
		$this->assertStringContainsString( 'line-height: calc(1em + 2px);', $css );
	}

	public function test_clean_line_height_appends_units_only_to_numeric_values() {
		$settings = new Stackable_Global_Settings();

		$this->assertSame( '1.5em', $settings->clean_line_height( 1.5, 'em' ) );
		$this->assertSame( '24px', $settings->clean_line_height( '24', 'px' ) );
		$this->assertSame( '1.5', $settings->clean_line_height( '1.5', '' ) );
		$this->assertSame( 'normal', $settings->clean_line_height( 'normal', 'em' ) );
		$this->assertSame( 'var(--line-height)', $settings->clean_line_height( 'var(--line-height)', 'em' ) );
		$this->assertSame( 'calc(1em + 2px)', $settings->clean_line_height( 'calc(1em + 2px)', 'em' ) );
	}
}
