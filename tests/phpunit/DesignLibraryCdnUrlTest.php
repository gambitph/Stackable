<?php
/**
 * Design Library CDN URL and cache-clear seams.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class DesignLibraryCdnUrlTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();
		Functions\when( 'trailingslashit' )->alias( function( $url ) {
			return rtrim( $url, '/\\' ) . '/';
		} );
		Functions\when( 'add_action' )->justReturn( true );
		if ( ! defined( 'STACKABLE_DESIGN_LIBRARY_URL' ) ) {
			define( 'STACKABLE_DESIGN_LIBRARY_URL', 'https://cdn.example' );
		}
		$this->require_plugin_file( 'src/design-library/init.php' );
	}

	public function test_cdn_url_defaults_to_the_library_constant() {
		// Another test may already have loaded plugin.php, which defines the
		// production CDN URL. PHP constants cannot be redefined, so assert
		// against whichever value is actually in effect.
		$this->assertSame(
			rtrim( STACKABLE_DESIGN_LIBRARY_URL, '/\\' ) . '/',
			Stackable_Design_Library::get_cdn_url()
		);
	}

	public function test_cdn_url_can_be_filtered() {
		add_filter( 'stackable_design_library_cdn_url', function() {
			return 'https://local.example/library/dist';
		} );

		$this->assertSame(
			'https://local.example/library/dist/',
			Stackable_Design_Library::get_cdn_url()
		);
	}
}
