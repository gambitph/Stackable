<?php
/**
 * Global colors sanitization and frontend CSS tests.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class GlobalColorsTest extends Stackable_TestCase {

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

		Functions\when( 'apply_filters' )->alias( function( $hook, $value ) {
			return $value;
		} );

		$this->require_plugin_file( 'src/global-settings.php' );
	}

	protected function tear_down() {
		unset( $GLOBALS['stackable_phpunit_is_frontend'] );
		parent::tear_down();
	}

	public function test_valid_css_colors_are_accepted() {
		$settings = new Stackable_Global_Settings();

		$valid_colors = array(
			'#fff',
			'#ffffff',
			'#ffffffff',
			'rgb(255, 0, 0)',
			'rgba(255, 0, 0, 0.5)',
			'hsl(120, 100%, 50%)',
			'hsla(120, 100%, 50%, 0.5)',
			'var(--primary-color)',
			'red',
			'transparent',
			'var(--stk-global-color-1, #16a34a)',
			'var(--wp--preset--color--primary, #333)',
			'var(--x, red)',
			'var(--x, rgba(0, 0, 0, 0.5))',
			'rgb(100%, 0%, 0%)',
			'rgba(100%, 0%, 0%, 0.5)',
			'hsl(0 0 100 / 0.1)',
			'hsl(120 50 50)',
			'hsla(240 100 50 / 0.5)',
		);

		foreach ( $valid_colors as $color ) {
			$this->assertTrue(
				$settings->is_valid_css_color( $color ),
				'Expected color to be valid: ' . $color
			);
		}
	}

	public function test_invalid_css_colors_are_rejected() {
		$settings = new Stackable_Global_Settings();

		$invalid_colors = array(
			'',
			'not-a-color',
			'#12',
			'#gggggg',
			'rgb(255, 0)',
			'rgba(255, 0, 0, 0.5); background: red',
			'url(https://example.com/image.png)',
			'expression(alert(1))',
			'var(--primary-color); color: red',
			array( 'red' ),
			null,
			123,
			'var(--x, #fff; } body{display:none} /*)',
			'var(--x, url(https://example.com/image.png))',
			'var(--x, linear-gradient(red, blue))',
			'var(--x, not-a-color)',
			'var(--x,)',
			'var(--x, #fff), red',
			'rgb(255, 0%, 0)',
			'rgb(100%, 128, 0%)',
			'rgba(255, 0%, 0, 0.5)',
			'hsl(0 0 100 /)',
			'hsl(0 0)',
		);

		foreach ( $invalid_colors as $color ) {
			$this->assertFalse(
				$settings->is_valid_css_color( $color ),
				'Expected color to be invalid: ' . print_r( $color, true )
			);
		}
	}

	public function test_sanitize_global_colors_preserves_valid_values() {
		$settings = new Stackable_Global_Settings();

		$input = array(
			array(
				array(
					'name'  => 'Brand Green',
					'slug'  => 'brand-green',
					'color' => '#16a34a',
					'rgb'   => '22, 163, 74',
				),
			),
		);

		$this->assertSame( $input, $settings->sanitize_global_colors( $input ) );
	}

	public function test_sanitize_global_colors_drops_invalid_color_values() {
		$settings = new Stackable_Global_Settings();

		$input = array(
			array(
				array(
					'name'  => 'Valid color',
					'slug'  => 'valid-color',
					'color' => '#16a34a',
					'rgb'   => '22, 163, 74',
				),
				array(
					'name'  => 'Invalid color',
					'slug'  => 'invalid-color',
					'color' => 'red; background: url(evil)',
					'rgb'   => '255, 0, 0',
				),
			),
		);

		$expected = array(
			array(
				array(
					'name'  => 'Valid color',
					'slug'  => 'valid-color',
					'color' => '#16a34a',
					'rgb'   => '22, 163, 74',
				),
			),
		);

		$this->assertSame( $expected, $settings->sanitize_global_colors( $input ) );
	}

	public function test_sanitize_global_colors_clears_invalid_rgb_components() {
		$settings = new Stackable_Global_Settings();

		$input = array(
			array(
				array(
					'name'  => 'Brand Green',
					'slug'  => 'brand-green',
					'color' => '#16a34a',
					'rgb'   => '255, 0, 0; background: red',
				),
			),
		);

		$expected = array(
			array(
				array(
					'name'  => 'Brand Green',
					'slug'  => 'brand-green',
					'color' => '#16a34a',
					'rgb'   => '',
				),
			),
		);

		$this->assertSame( $expected, $settings->sanitize_global_colors( $input ) );
	}

	public function test_color_add_global_styles_prints_valid_colors() {
		$settings = new Stackable_Global_Settings();

		$this->options['stackable_global_colors'] = array(
			array(
				array(
					'slug'  => 'brand-green',
					'color' => '#16a34a',
					'rgb'   => '22, 163, 74',
				),
			),
		);

		$css = $settings->color_add_global_styles( '' );

		$this->assertStringContainsString( '--brand-green: #16a34a;', $css );
		$this->assertStringContainsString( '--brand-green-rgba: 22, 163, 74;', $css );
	}

	public function test_color_add_global_styles_skips_invalid_slugs() {
		$settings = new Stackable_Global_Settings();

		$this->options['stackable_global_colors'] = array(
			array(
				array(
					'slug'  => 'brand-green; background',
					'color' => '#16a34a',
					'rgb'   => '22, 163, 74',
				),
			),
		);

		$css = $settings->color_add_global_styles( '' );

		$this->assertStringNotContainsString( 'brand-green', $css );
	}

	public function test_color_add_global_styles_does_not_print_invalid_stored_colors() {
		$settings = new Stackable_Global_Settings();

		$this->options['stackable_global_colors'] = array(
			array(
				array(
					'slug'  => 'unsafe-color',
					'color' => 'red; background: url(evil)',
					'rgb'   => '255, 0, 0',
				),
			),
		);

		$css = $settings->color_add_global_styles( '' );

		$this->assertStringNotContainsString( 'unsafe-color', $css );
		$this->assertStringNotContainsString( 'background', $css );
	}

	public function test_color_add_global_styles_skips_invalid_rgb_components() {
		$settings = new Stackable_Global_Settings();

		$this->options['stackable_global_colors'] = array(
			array(
				array(
					'slug'  => 'brand-green',
					'color' => '#16a34a',
					'rgb'   => '22, 163, 74; background: red',
				),
			),
		);

		$css = $settings->color_add_global_styles( '' );

		$this->assertStringContainsString( '--brand-green: #16a34a;', $css );
		$this->assertStringNotContainsString( '--brand-green-rgba:', $css );
	}
}
