<?php
/**
 * Theme and Font Library fonts are not loaded from Google Fonts,
 * even when the typography name uses different letter case (#3834).
 *
 * @package Stackable
 */

if ( ! class_exists( 'WP_Font_Face_Resolver' ) ) {
	/**
	 * Stand-in for WordPress's font resolver so tests can feed font families
	 * without booting WordPress.
	 */
	class WP_Font_Face_Resolver {
		/**
		 * Font-face groups, in the same shape get_fonts_from_theme_json() returns.
		 *
		 * @var array
		 */
		public static $fonts = array();

		public static function get_fonts_from_theme_json() {
			return self::$fonts;
		}
	}
}

if ( ! class_exists( 'WP_REST_Response' ) ) {
	class WP_REST_Response {
		public $data;
		public $status;

		public function __construct( $data = null, $status = 200 ) {
			$this->data = $data;
			$this->status = $status;
		}
	}
}

class ThemeFontsTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();

		// Reset cached font lists so each test starts clean.
		WP_Font_Face_Resolver::$fonts = array();
		if ( class_exists( 'Stackable_Theme_Fonts' ) ) {
			Stackable_Theme_Fonts::$theme_fonts = false;
		}
		if ( class_exists( 'Stackable_Google_Fonts' ) ) {
			Stackable_Google_Fonts::$google_fonts = array();
			Stackable_Google_Fonts::$done_registering = array();
		}

		$this->require_plugin_file( 'src/fonts.php' );
	}

	protected function tear_down() {
		if ( class_exists( 'Stackable_Theme_Fonts' ) ) {
			Stackable_Theme_Fonts::$theme_fonts = false;
		}
		if ( class_exists( 'Stackable_Google_Fonts' ) ) {
			Stackable_Google_Fonts::$google_fonts = array();
			Stackable_Google_Fonts::$done_registering = array();
		}
		WP_Font_Face_Resolver::$fonts = array();
		parent::tear_down();
	}

	/**
	 * Build the structure WP_Font_Face_Resolver::get_fonts_from_theme_json() returns:
	 * a list of font-face groups, each starting with a font-family name.
	 *
	 * Font Library fonts also come through this method, because WordPress
	 * merges them into typography.fontFamilies in wp_get_global_settings().
	 *
	 * @param array $family_names Font family names as theme.json / the Font Library wrote them.
	 */
	protected function set_resolver_fonts( $family_names ) {
		$fonts = array();
		foreach ( $family_names as $name ) {
			$fonts[] = array(
				array(
					'font-family' => $name,
				),
			);
		}
		WP_Font_Face_Resolver::$fonts = $fonts;
		Stackable_Theme_Fonts::$theme_fonts = false;
	}

	public function test_theme_font_matches_regardless_of_letter_case() {
		$this->set_resolver_fonts( array( 'Manrope' ) );

		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'Manrope' ) );
		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'manrope' ) );
		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'MANROPE' ) );
	}

	public function test_font_library_font_matches_regardless_of_letter_case() {
		$this->set_resolver_fonts( array( 'Open Sans' ) );

		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'Open Sans' ) );
		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'open sans' ) );
	}

	public function test_ordinary_google_font_is_not_treated_as_a_theme_font() {
		$this->set_resolver_fonts( array( 'Manrope' ) );

		$this->assertFalse( Stackable_Theme_Fonts::is_theme_font( 'Roboto' ) );
	}

	public function test_theme_and_library_fonts_are_not_enqueued_from_google() {
		$this->set_resolver_fonts( array( 'Manrope', 'Open Sans' ) );

		Stackable_Google_Fonts::register_font( 'Manrope' );
		Stackable_Google_Fonts::register_font( 'manrope' );
		Stackable_Google_Fonts::register_font( 'Open Sans' );
		Stackable_Google_Fonts::register_font( 'open sans' );

		$this->assertArrayNotHasKey( 'Manrope', Stackable_Google_Fonts::$google_fonts );
		$this->assertArrayNotHasKey( 'manrope', Stackable_Google_Fonts::$google_fonts );
		$this->assertArrayNotHasKey( 'Open Sans', Stackable_Google_Fonts::$google_fonts );
		$this->assertArrayNotHasKey( 'open sans', Stackable_Google_Fonts::$google_fonts );
	}

	public function test_ordinary_google_fonts_are_still_enqueued() {
		$this->set_resolver_fonts( array( 'Manrope' ) );

		Stackable_Google_Fonts::register_font( 'Roboto' );

		$this->assertArrayHasKey( 'Roboto', Stackable_Google_Fonts::$google_fonts );
	}

	public function test_rest_response_keeps_original_font_family_names() {
		$this->set_resolver_fonts( array( 'Manrope', 'Open Sans' ) );

		$response = Stackable_Theme_Fonts::get_theme_fonts();

		$this->assertSame( array( 'Manrope', 'Open Sans' ), $response->data );
	}

	public function test_rest_response_keeps_both_spellings_when_letter_case_differs() {
		// Two theme presets can name the same family with different letter case.
		// The editor's Theme Fonts list uses exact string matches, so both
		// original names must still be returned.
		$this->set_resolver_fonts( array( 'Manrope', 'manrope' ) );

		$response = Stackable_Theme_Fonts::get_theme_fonts();

		$this->assertSame( array( 'Manrope', 'manrope' ), $response->data );
		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'Manrope' ) );
		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'manrope' ) );
		$this->assertTrue( Stackable_Theme_Fonts::is_theme_font( 'MANROPE' ) );
	}
}
