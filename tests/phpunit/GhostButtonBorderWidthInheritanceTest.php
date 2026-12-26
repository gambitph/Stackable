<?php
/**
 * Theme inheritance should not override Design System ghost border width.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class GhostButtonBorderWidthInheritanceTest extends Stackable_TestCase {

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
			'blocks' => array(
				'core/button' => array(
					'variations' => array(
						'outline' => array(
							'border' => array(
								'width' => '2px',
								'style' => 'solid',
								'color' => 'currentColor',
							),
							':hover' => array(
								'border' => array(
									'width' => '3px',
									'style' => 'solid',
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
			if ( empty( $styles['border'] ) ) {
				return false;
			}

			$declarations = array();

			if ( ! empty( $styles['border']['width'] ) ) {
				$declarations['border-width'] = $styles['border']['width'];
				$declarations['border-top-width'] = $styles['border']['width'];
				$declarations['border-right-width'] = $styles['border']['width'];
				$declarations['border-bottom-width'] = $styles['border']['width'];
				$declarations['border-left-width'] = $styles['border']['width'];
			}

			if ( ! empty( $styles['border']['style'] ) ) {
				$declarations['border-style'] = $styles['border']['style'];
			}

			if ( ! empty( $styles['border']['color'] ) ) {
				$declarations['border-color'] = $styles['border']['color'];
			}

			return empty( $declarations ) ? false : array( 'declarations' => $declarations );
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

	protected function get_ghost_rules() {
		return array(
			'ghost' => $this->get_generated_rule_by_selector(
				':where(.stk-block-button, .stk-block-pagination).is-style-ghost > .stk-button'
			),
			'ghost_hover' => $this->get_generated_rule_by_selector(
				':where(.stk-block-button, .stk-block-pagination).is-style-ghost > .stk-button:hover'
			),
		);
	}

	protected function configure_global_ghost_border_width() {
		$this->options['stackable_global_buttons_and_icons'] = array(
			'button-ghost-border-width' => array(
				'desktop' => array(
					'top' => 5,
					'right' => 5,
					'bottom' => 5,
					'left' => 5,
				),
			),
		);
	}

	public function test_skips_theme_ghost_border_width_when_global_ghost_width_is_configured() {
		$this->configure_global_ghost_border_width();

		$this->generate_inheritance();

		$ghost_rules = $this->get_ghost_rules();

		foreach ( $ghost_rules as $rule ) {
			$this->assertArrayNotHasKey(
				'--stk-button-ghost-border-width',
				$rule['declarations']
			);

			foreach ( array(
				'border-width',
				'border-top-width',
				'border-right-width',
				'border-bottom-width',
				'border-left-width',
				'border-style',
			) as $property ) {
				$this->assertArrayNotHasKey( $property, $rule['declarations'] );
			}
		}
	}

	public function test_preserves_theme_ghost_border_width_when_global_ghost_width_is_unset() {
		$this->generate_inheritance();

		$ghost_rules = $this->get_ghost_rules();

		$this->assertSame(
			'2px',
			$ghost_rules['ghost']['declarations']['--stk-button-ghost-border-width']
		);
		$this->assertArrayNotHasKey( 'border-width', $ghost_rules['ghost']['declarations'] );

		$this->assertSame(
			'3px',
			$ghost_rules['ghost_hover']['declarations']['--stk-button-ghost-border-width']
		);
		$this->assertArrayNotHasKey( 'border-width', $ghost_rules['ghost_hover']['declarations'] );
	}

	public function test_preserves_theme_ghost_border_width_when_global_ghost_width_is_empty() {
		$this->options['stackable_global_buttons_and_icons'] = array(
			'button-ghost-border-width' => array(),
		);

		$this->generate_inheritance();

		$ghost_rules = $this->get_ghost_rules();

		$this->assertSame(
			'2px',
			$ghost_rules['ghost']['declarations']['--stk-button-ghost-border-width']
		);
	}

	public function test_global_ghost_width_setting_change_invalidates_cache() {
		$this->generate_inheritance();

		$this->assertSame( 1, $this->generation_count );

		$this->configure_global_ghost_border_width();

		$this->generate_inheritance();

		$this->assertSame( 2, $this->generation_count );

		$this->generate_inheritance();

		$this->assertSame( 2, $this->generation_count );
	}

	public function test_ghost_overlay_css_is_emitted_only_when_global_ghost_width_is_set() {
		$this->require_plugin_file( 'src/plugins/global-settings/buttons-and-icons/index.php' );

		$overlay_selector = '.is-style-ghost .stk-button::before';
		$overlay_declaration = 'border-style:solid';
		$unset_var = '--stk-button-ghost-border-width:unset';

		$css = Stackable_Global_Buttons_And_Icons::get_ghost_overlay_border_style_css( array(
			'button-ghost-border-width' => array(
				'desktop' => array(
					'top' => 5,
					'right' => 5,
					'bottom' => 5,
					'left' => 5,
				),
			),
		) );

		$this->assertStringContainsString( $overlay_declaration, $css );
		$this->assertStringContainsString( $overlay_selector, $css );
		$this->assertStringContainsString( $unset_var, $css );

		$this->assertSame( '', Stackable_Global_Buttons_And_Icons::get_ghost_overlay_border_style_css( false ) );
		$this->assertSame( '', Stackable_Global_Buttons_And_Icons::get_ghost_overlay_border_style_css( array() ) );
		$this->assertSame( '', Stackable_Global_Buttons_And_Icons::get_ghost_overlay_border_style_css( array(
			'button-padding' => array(
				'desktop' => array( 'top' => 12 ),
			),
		) ) );
		$this->assertSame( '', Stackable_Global_Buttons_And_Icons::get_ghost_overlay_border_style_css( array(
			'button-ghost-border-width' => array(),
		) ) );
	}
}
