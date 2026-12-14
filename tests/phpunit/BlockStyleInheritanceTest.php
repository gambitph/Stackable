<?php
/**
 * Tests for Stackable block style inheritance.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class BlockStyleInheritanceTest extends Stackable_TestCase {

	protected $options = array();

	protected $transients = array();

	protected $generated_rules = array();

	protected $generation_count = 0;

	protected function set_up() {
		parent::set_up();

		$this->options = array();
		$this->transients = array();
		$this->generated_rules = array();
		$this->generation_count = 0;

		Functions\when( 'get_option' )->alias( function( $name, $default = false ) {
			return array_key_exists( $name, $this->options )
				? $this->options[ $name ]
				: $default;
		} );

		Functions\when( 'wp_get_global_styles' )->justReturn( array(
			'elements' => array(
				'button' => array(
					'border' => array(
						'radius' => '16px',
					),
					':hover' => array(
						'border' => array(
							'radius' => '20px',
						),
					),
				),
			),
			'blocks' => array(
				'core/button' => array(
					'variations' => array(
						'outline' => array(
							'border' => array(
								'radius' => '12px',
							),
							':hover' => array(
								'border' => array(
									'radius' => '24px',
								),
							),
						),
					),
				),
			),
		) );

		Functions\when( 'get_transient' )->alias( function( $name ) {
			return $this->transients[ $name ] ?? false;
		} );

		Functions\when( 'set_transient' )->alias( function( $name, $value ) {
			$this->transients[ $name ] = $value;
			return true;
		} );

		Functions\when( 'wp_style_engine_get_styles' )->alias( function( $styles ) {
			if ( empty( $styles['border']['radius'] ) ) {
				return false;
			}

			return array(
				'declarations' => array(
					'border-radius' => $styles['border']['radius'],
				),
			);
		} );

		Functions\when( 'wp_style_engine_get_stylesheet_from_css_rules' )->alias( function( $rules ) {
			$this->generated_rules = $rules;
			++$this->generation_count;

			return 'generated-css';
		} );

		$this->require_plugin_file( 'src/plugins/theme-block-style-inheritance/index.php' );
	}

	protected function generate_inheritance() {
		$inheritance = new Stackable_Block_Style_Inheritance();

		return $inheritance->add_block_style_inheritance( '' );
	}

	public function test_removes_theme_button_radius_when_global_radius_is_configured() {
		$this->options['stackable_global_buttons_and_icons'] = array(
			'button-border-radius' => array(
				'desktop' => array(
					'top' => '8px',
					'right' => '8px',
					'bottom' => '8px',
					'left' => '8px',
				),
			),
		);

		$this->generate_inheritance();

		$this->assertArrayNotHasKey(
			'border-radius',
			$this->generated_rules[1]['declarations']
		);

		$this->assertArrayNotHasKey(
			'border-radius',
			$this->generated_rules[2]['declarations']
		);

		$this->assertArrayNotHasKey(
			'border-radius',
			$this->generated_rules[5]['declarations']
		);

		$this->assertArrayNotHasKey(
			'border-radius',
			$this->generated_rules[6]['declarations']
		);
	}

	public function test_preserves_theme_button_radius_when_global_radius_is_unset() {
		$this->generate_inheritance();

		$this->assertSame(
			'16px',
			$this->generated_rules[1]['declarations']['border-radius']
		);

		$this->assertSame(
			'20px',
			$this->generated_rules[2]['declarations']['border-radius']
		);

		$this->assertSame(
			'12px',
			$this->generated_rules[5]['declarations']['border-radius']
		);

		$this->assertSame(
			'24px',
			$this->generated_rules[6]['declarations']['border-radius']
		);
	}

	public function test_preserves_theme_button_radius_when_global_radius_is_empty() {
		$this->options['stackable_global_buttons_and_icons'] = array(
			'button-border-radius' => array(),
		);

		$this->generate_inheritance();

		$this->assertSame(
			'16px',
			$this->generated_rules[1]['declarations']['border-radius']
		);

		$this->assertSame(
			'20px',
			$this->generated_rules[2]['declarations']['border-radius']
		);

		$this->assertSame(
			'12px',
			$this->generated_rules[5]['declarations']['border-radius']
		);

		$this->assertSame(
			'24px',
			$this->generated_rules[6]['declarations']['border-radius']
		);
	}

	public function test_global_radius_setting_change_invalidates_cache() {
		$this->generate_inheritance();

		$this->assertSame( 1, $this->generation_count );

		$this->options['stackable_global_buttons_and_icons'] = array(
			'button-border-radius' => array(
				'desktop' => array(
					'top' => '8px',
				),
			),
		);

		$this->generate_inheritance();

		$this->assertSame( 2, $this->generation_count );

		$this->generate_inheritance();

		$this->assertSame( 2, $this->generation_count );
	}
}
