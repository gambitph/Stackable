<?php
/**
 * Tests for global typography CSS generation.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class GlobalTypographyTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();

		Functions\when( 'get_option' )->justReturn( array() );

		$this->require_plugin_file( 'src/global-settings.php' );
	}

	public function test_clean_font_size_appends_unit_to_numeric_values() {
		$settings = new Stackable_Global_Settings();

		$this->assertSame( '33px', $settings->clean_font_size( '33', 'px' ) );
		$this->assertSame( '2.5em', $settings->clean_font_size( '2.5', 'em' ) );
	}

	public function test_clean_font_size_does_not_append_existing_unit() {
		$settings = new Stackable_Global_Settings();

		$this->assertSame( '33px', $settings->clean_font_size( '33px', 'px' ) );
		$this->assertSame( '1.5rem', $settings->clean_font_size( '1.5rem', 'px' ) );
	}

	public function test_clean_font_size_preserves_css_variables() {
		$settings = new Stackable_Global_Settings();

		$this->assertSame(
			'var(--font-size)',
			$settings->clean_font_size( 'var(--font-size)', 'px' )
		);
	}

	public function test_get_font_family_preserves_single_google_font_behavior() {
		$settings = new Stackable_Global_Settings();

		$this->assertSame(
			'"Roboto", sans-serif',
			$settings->get_font_family( 'Roboto' )
		);
	}

	public function test_get_font_family_preserves_comma_separated_font_stacks() {
		$settings = new Stackable_Global_Settings();

		$this->assertSame(
			'Georgia, serif',
			$settings->get_font_family( 'Georgia, serif' )
		);
	}
}
