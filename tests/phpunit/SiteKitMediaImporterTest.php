<?php
/**
 * Site Kit partial media selection coverage.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

if ( ! class_exists( 'WP_Font_Utils' ) ) {
	class WP_Font_Utils {
		public static function get_allowed_font_mime_types() {
			return array(
				'otf' => 'application/vnd.ms-opentype',
				'ttf' => 'font/sfnt',
				'woff' => 'font/woff',
				'woff2' => 'font/woff2',
			);
		}
	}
}

class SiteKitMediaImporterTest extends Stackable_TestCase {

	protected function set_up() {
		parent::set_up();
		$this->require_plugin_file( 'src/site-kits/import/class-media-importer.php' );
	}

	public function test_preflight_accepts_font_library_media() {
		$font_file = tempnam( sys_get_temp_dir(), 'stk-font-' );
		file_put_contents( $font_file, 'font-fixture' );

		try {
			Functions\when( 'sanitize_file_name' )->returnArg( 1 );
			Functions\when( 'wp_basename' )->alias( 'basename' );
			Functions\when( 'get_allowed_mime_types' )->justReturn( array( 'png' => 'image/png' ) );
			Functions\when( 'wp_check_filetype_and_ext' )->alias( function( $source, $filename, $mimes = array() ) {
				return isset( $mimes['woff2'] )
					? array( 'ext' => 'woff2', 'type' => $mimes['woff2'], 'proper_filename' => false )
					: array( 'ext' => false, 'type' => false, 'proper_filename' => false );
			} );

			$importer = new Stackable_Site_Kit_Media_Importer( new stdClass() );
			$result = $importer->preflight(
				array(
					'media' => array(
						array(
							'id' => 'designer-font',
							'path' => 'assets/fonts/designer-font.woff2',
							'mimeType' => 'font/woff2',
						),
					),
				),
				array( 'assets/fonts/designer-font.woff2' => $font_file )
			);

			$this->assertTrue( $result );
		} finally {
			unlink( $font_file );
		}
	}

	public function test_imports_font_media_and_rewrites_the_global_styles_path() {
		$source = tempnam( sys_get_temp_dir(), 'stk-font-source-' );
		$uploaded = tempnam( sys_get_temp_dir(), 'stk-font-uploaded-' );
		file_put_contents( $source, 'font-fixture' );

		try {
			Functions\when( 'sanitize_file_name' )->returnArg( 1 );
			Functions\when( 'wp_basename' )->alias( 'basename' );
			Functions\when( 'get_allowed_mime_types' )->justReturn( array( 'png' => 'image/png' ) );
			Functions\when( 'wp_check_filetype_and_ext' )->alias( function( $file, $filename, $mimes = array() ) {
				return array( 'ext' => 'woff2', 'type' => $mimes['woff2'], 'proper_filename' => false );
			} );
			Functions\when( 'get_posts' )->justReturn( array() );
			Functions\when( 'wp_upload_bits' )->alias( function( $filename, $deprecated, $contents ) use ( $uploaded ) {
				file_put_contents( $uploaded, $contents );
				return array(
					'file' => $uploaded,
					'url' => 'https://target.test/wp-content/uploads/designer-font.woff2',
					'type' => 'font/woff2',
					'error' => false,
				);
			} );
			Functions\when( 'wp_insert_attachment' )->justReturn( 101 );
			Functions\when( 'update_post_meta' )->justReturn( true );
			Functions\when( 'wp_generate_attachment_metadata' )->justReturn( array() );

			$recorded = array();
			$rollback = new class( $recorded ) {
				public $recorded;

				public function __construct( &$recorded ) {
					$this->recorded = &$recorded;
				}

				public function record_new_attachment( $attachment_id ) {
					$this->recorded[] = $attachment_id;
				}
			};
			$importer = new Stackable_Site_Kit_Media_Importer( $rollback );
			$package = array(
				'slug' => 'consultant',
				'media' => array(
					array(
						'id' => 'designer-font',
						'path' => 'assets/fonts/designer-font.woff2',
						'mimeType' => 'font/woff2',
						'title' => 'Designer Font',
						'alt' => '',
						'caption' => '',
					),
				),
			);

			$result = $importer->import( $package, array( 'assets/fonts/designer-font.woff2' => $source ) );

			$this->assertSame( 'https://target.test/wp-content/uploads/designer-font.woff2', $result['designer-font']['url'] );
			$this->assertSame( array( 101 ), $recorded );
			$this->assertSame(
				'https://target.test/wp-content/uploads/designer-font.woff2',
				$importer->rewrite_value( 'assets/fonts/designer-font.woff2' )
			);
		} finally {
			unlink( $source );
			unlink( $uploaded );
		}
	}

	public function test_selects_only_media_referenced_by_selected_groups() {
		$importer = new Stackable_Site_Kit_Media_Importer( new stdClass() );
		$package = array(
			'media' => array(
				array( 'id' => 'page-image', 'path' => 'assets/page.png' ),
				array( 'id' => 'theme-image', 'path' => 'assets/theme.png' ),
			),
		);

		$selected = $importer->select(
			$package,
			array( array( 'styles' => array( 'background' => 'url(assets/theme.png)' ) ) )
		);

		$this->assertSame( array( 'theme-image' ), array_column( $selected, 'id' ) );
	}

	public function test_selects_media_referenced_only_by_a_serialized_attachment_token() {
		Brain\Monkey\Functions\when( 'parse_blocks' )->justReturn(
			array(
				array(
					'attrs' => array( 'stkSiteKitMediaIds' => array( 'id' => 'page-image' ) ),
					'innerBlocks' => array(),
				),
			)
		);
		$importer = new Stackable_Site_Kit_Media_Importer( new stdClass() );
		$package = array(
			'media' => array( array( 'id' => 'page-image', 'path' => 'assets/page.png' ) ),
		);

		$selected = $importer->select(
			$package,
			array( '<!-- wp:image {"stkSiteKitMediaIds":{"id":"page-image"}} /-->' )
		);

		$this->assertSame( array( 'page-image' ), array_column( $selected, 'id' ) );
	}

	public function test_restores_attachment_tokens_without_discarding_ordinary_object_fields() {
		$importer = new Stackable_Site_Kit_Media_Importer( new stdClass() );
		$property = new ReflectionProperty( $importer, 'map' );
		$property->setValue(
			$importer,
			array(
				'hero-office' => array(
					'id' => 101,
					'url' => 'https://target.test/uploads/hero-office.png',
					'path' => 'assets/hero-office.png',
				),
			)
		);

		$rewritten = $importer->rewrite_value(
			array(
				'images' => array(
					array( 'url' => 'assets/hero-office.png', 'alt' => 'Office team', 'caption' => 2026 ),
				),
				'stkSiteKitMediaIds' => array(
					'images' => array( array( 'id' => 'hero-office' ) ),
				),
			)
		);

		$this->assertSame( 101, $rewritten['images'][0]['id'] );
		$this->assertSame( 'https://target.test/uploads/hero-office.png', $rewritten['images'][0]['url'] );
		$this->assertSame( 'Office team', $rewritten['images'][0]['alt'] );
		$this->assertSame( 2026, $rewritten['images'][0]['caption'] );
		$this->assertArrayNotHasKey( 'stkSiteKitMediaIds', $rewritten );
	}
}
