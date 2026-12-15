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
						'radius' => array(
							'topLeft' => '11px',
							'topRight' => '12px',
							'bottomRight' => '13px',
							'bottomLeft' => '14px',
						),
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
								'radius' => array(
									'topLeft' => '21px',
									'topRight' => '22px',
									'bottomRight' => '23px',
									'bottomLeft' => '24px',
								),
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

			$radius = $styles['border']['radius'];

			if ( is_array( $radius ) ) {
				$corner_properties = array(
					'topLeft' => 'border-top-left-radius',
					'topRight' => 'border-top-right-radius',
					'bottomRight' => 'border-bottom-right-radius',
					'bottomLeft' => 'border-bottom-left-radius',
				);

				$declarations = array();

				foreach ( $corner_properties as $corner => $property ) {
					if ( isset( $radius[ $corner ] ) ) {
						$declarations[ $property ] = $radius[ $corner ];
					}
				}

				return array( 'declarations' => $declarations );
			}

			return array(
				'declarations' => array(
					'border-radius' => $radius,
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

	protected function get_generated_rule_by_selector( $selector ) {
		foreach ( $this->generated_rules as $rule ) {
			if ( $rule['selector'] === $selector ) {
				return $rule;
			}
		}

		$this->fail( sprintf( 'No generated rule found for selector: %s', $selector ) );
	}

	protected function get_button_rules() {
		return array(
			'button' => $this->get_generated_rule_by_selector(
				':where(.stk-block-button, .stk-block-icon-button, .stk-block-pagination):not(.is-style-link) .stk-button'
			),
			'button_hover' => $this->get_generated_rule_by_selector(
				':where(.stk-block-button, .stk-block-icon-button, .stk-block-pagination):not(.is-style-link) .stk-button:hover'
			),
			'ghost' => $this->get_generated_rule_by_selector(
				':where(.stk-block-button, .stk-block-pagination).is-style-ghost > .stk-button'
			),
			'ghost_hover' => $this->get_generated_rule_by_selector(
				':where(.stk-block-button, .stk-block-pagination).is-style-ghost > .stk-button:hover'
			),
		);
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

		$button_rules = $this->get_button_rules();

		$this->assertArrayNotHasKey(
			'border-radius',
			$button_rules['button']['declarations']
		);

		$this->assertArrayNotHasKey(
			'border-radius',
			$button_rules['button_hover']['declarations']
		);

		$this->assertArrayNotHasKey(
			'border-radius',
			$button_rules['ghost']['declarations']
		);

		$this->assertArrayNotHasKey(
			'border-radius',
			$button_rules['ghost_hover']['declarations']
		);

		foreach ( $button_rules as $rule ) {
			foreach ( array(
				'border-top-left-radius',
				'border-top-right-radius',
				'border-bottom-right-radius',
				'border-bottom-left-radius',
			) as $property ) {
				$this->assertArrayNotHasKey( $property, $rule['declarations'] );
			}
		}
	}

	public function test_preserves_theme_button_radius_when_global_radius_is_unset() {
		$this->generate_inheritance();

		$button_rules = $this->get_button_rules();

		$this->assertSame(
			array(
				'border-top-left-radius' => '11px',
				'border-top-right-radius' => '12px',
				'border-bottom-right-radius' => '13px',
				'border-bottom-left-radius' => '14px',
			),
			array_intersect_key(
				$button_rules['button']['declarations'],
				array_flip( array(
					'border-top-left-radius',
					'border-top-right-radius',
					'border-bottom-right-radius',
					'border-bottom-left-radius',
				) )
			)
		);

		$this->assertSame(
			'20px',
			$button_rules['button_hover']['declarations']['border-radius']
		);

		$this->assertSame(
			array(
				'border-top-left-radius' => '21px',
				'border-top-right-radius' => '22px',
				'border-bottom-right-radius' => '23px',
				'border-bottom-left-radius' => '24px',
			),
			array_intersect_key(
				$button_rules['ghost']['declarations'],
				array_flip( array(
					'border-top-left-radius',
					'border-top-right-radius',
					'border-bottom-right-radius',
					'border-bottom-left-radius',
				) )
			)
		);

		$this->assertSame(
			'24px',
			$button_rules['ghost_hover']['declarations']['border-radius']
		);
	}

	public function test_preserves_theme_button_radius_when_global_radius_is_empty() {
		$this->options['stackable_global_buttons_and_icons'] = array(
			'button-border-radius' => array(),
		);

		$this->generate_inheritance();

		$button_rules = $this->get_button_rules();

		$this->assertSame(
			array(
				'border-top-left-radius' => '11px',
				'border-top-right-radius' => '12px',
				'border-bottom-right-radius' => '13px',
				'border-bottom-left-radius' => '14px',
			),
			array_intersect_key(
				$button_rules['button']['declarations'],
				array_flip( array(
					'border-top-left-radius',
					'border-top-right-radius',
					'border-bottom-right-radius',
					'border-bottom-left-radius',
				) )
			)
		);

		$this->assertSame(
			'20px',
			$button_rules['button_hover']['declarations']['border-radius']
		);

		$this->assertSame(
			array(
				'border-top-left-radius' => '21px',
				'border-top-right-radius' => '22px',
				'border-bottom-right-radius' => '23px',
				'border-bottom-left-radius' => '24px',
			),
			array_intersect_key(
				$button_rules['ghost']['declarations'],
				array_flip( array(
					'border-top-left-radius',
					'border-top-right-radius',
					'border-bottom-right-radius',
					'border-bottom-left-radius',
				) )
			)
		);

		$this->assertSame(
			'24px',
			$button_rules['ghost_hover']['declarations']['border-radius']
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
