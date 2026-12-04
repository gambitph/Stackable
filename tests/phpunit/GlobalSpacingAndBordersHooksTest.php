<?php
/**
 * Global spacing and borders hooks are registered for frontend requests only.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class GlobalSpacingAndBordersHooksTest extends Stackable_TestCase {

	private $original_get;

	protected function set_up() {
		parent::set_up();

		$this->original_get = $_GET;

		$GLOBALS['stackable_phpunit_is_frontend'] = false;

		Functions\when( 'wp_doing_ajax' )->justReturn( false );
		Functions\when( 'wp_is_json_request' )->justReturn( false );

		$this->require_plugin_file( 'src/frontend-css.php' );
		$this->require_plugin_file( 'src/plugins/global-settings/spacing-and-borders/index.php' );

		// The production file instantiates the class when first loaded.
		// Clear those hooks so each test can exercise its own request context.
		$this->captured_filters = array();
	}

	protected function tear_down() {
		$_GET = $this->original_get;

		unset( $GLOBALS['stackable_phpunit_is_frontend'] );

		parent::tear_down();
	}

	public function test_spacing_styles_are_registered_for_frontend_rest_requests() {
		Functions\when( 'wp_is_json_request' )->justReturn( true );

		new Stackable_Global_Spacing_And_Borders();

		$this->assertArrayHasKey( 'stackable_inline_styles_nodep', $this->captured_filters );
		$this->assertNotEmpty( $this->captured_filters['stackable_inline_styles_nodep'] );
	}

	public function test_spacing_styles_are_not_registered_for_editor_rest_previews() {
		Functions\when( 'wp_is_json_request' )->justReturn( true );

		$_GET['context'] = 'edit';

		new Stackable_Global_Spacing_And_Borders();

		$this->assertArrayNotHasKey( 'stackable_inline_styles_nodep', $this->captured_filters );
	}
}
