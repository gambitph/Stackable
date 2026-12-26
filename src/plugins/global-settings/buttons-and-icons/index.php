<?php
/**
 * Global Spacing and Borders
 */

// Exit if accessed directly.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'Stackable_Global_Buttons_And_Icons' ) ) {

	/**
	 * Stackable Global Block Spacing and Borders
	 */
    class Stackable_Global_Buttons_And_Icons {

		/**
		 * Initialize
		 */
  		function __construct() {
			// Register our settings.
			add_action( 'register_stackable_global_settings', array( $this, 'register_buttons_and_icons' ) );
			add_action( 'stackable_early_version_upgraded',  array( $this, 'migrate_buttons_and_icons_schema_changes' ), 10, 2 );

			// Also over AJAX, blocks rendered there carry their CSS (see
			// Stackable_Frontend_CSS_Printer), which needs the global styles too.
			if ( is_frontend() || wp_doing_ajax() ) {

				/**
				 * Global Spacing and Borders hooks
				 */
				// Add the Global Spacing and Borders styles in the frontend only.
				add_filter( 'stackable_inline_styles_nodep', array( $this, 'add_global_buttons_and_icons_styles' ) );
			}
		}

		/**
		 * Register the settings we need for global spacing and borders.
		 *
		 * @return void
		 */
		public function register_buttons_and_icons() {
			$four_range_properties = Stackable_Global_Settings::get_four_range_properties();
			$string_four_range_properties = Stackable_Global_Settings::get_string_four_range_properties();
			$string_properties = Stackable_Global_Settings::get_string_properties();
			$number_properties = Stackable_Global_Settings::get_number_properties();

			register_setting(
				'stackable_global_settings',
				'stackable_global_buttons_and_icons',
				array(
					'type' => 'object',
					'description' => __( 'Stackable global buttons and icons', STACKABLE_I18N ),
					'sanitize_callback' => array( $this, 'sanitize_array_setting' ),
					'show_in_rest' => array(
						'schema' => array(
							'properties' => array(
								'button-min-height' => $string_properties,
								'button-padding' => $string_four_range_properties,
								'icon-button-padding' => $string_four_range_properties,
								'button-border-style' => $string_properties,
								'button-border-width' => $four_range_properties,
								'button-ghost-border-width' => $four_range_properties,
								'button-border-radius' => $string_four_range_properties,
								'button-box-shadow' => $string_properties,
								'button-icon-size' => $number_properties,
								'button-icon-gap' => $string_properties,
								'button-column-gap' => $string_properties,
								'button-row-gap' => $string_properties,

								'icon-list-icon-size' => $number_properties,
								'icon-list-row-gap' => $string_properties,
								'icon-list-icon-gap' => $number_properties,
								'icon-list-indentation' => $number_properties,

								'icon-size' => $number_properties
							)
						)
					),
					'default' => '',
				)
			);
		}

		public function sanitize_array_setting( $input ) {
			return ! is_array( $input ) ? array( array() ) : $input;
		}

		/**-----------------------------------------------------------------------------
		 * Global Buttons and Icons functions
		 *-----------------------------------------------------------------------------*/
		/**
		 * Add our global buttons and Icons styles in the frontend.
		 *
		 * @param String $current_css
		 * @return String
		 */
		public function add_global_buttons_and_icons_styles( $current_css ) {
			$generated_css = Stackable_Global_Settings::generate_global_block_layouts( 'stackable_global_buttons_and_icons', 'Global Buttons and Icons' );

			if ( ! $generated_css ) {
				return $current_css;
			}

			// Ghost buttons paint their border on ::before. Design System
			// default button-border-style is none, which hides that overlay.
			// Only force a visible style when the user set ghost border width.
			$generated_css .= self::get_ghost_overlay_border_style_css(
				get_option( 'stackable_global_buttons_and_icons' )
			);

			// Add a body class if there are any global buttons and icons styles.
			if ( $generated_css !== '' ) {
				add_filter( 'body_class', array( $this, 'add_body_class_buttons_and_icons' ) );
				wp_enqueue_style( 'ugb-style-css-design-system' );
			}

			$current_css .= $generated_css;
			return apply_filters( 'stackable_frontend_css' , $current_css );
		}

		/**
		 * CSS that lets Design System ghost border width show on the overlay.
		 *
		 * Theme inheritance can pin --stk-button-ghost-border-width on the
		 * button, which beats the Design System :root value. Unset that, drop
		 * leftover theme borders on the element, and force a visible style on
		 * ::before. Only when the user set Button Ghost Border Width.
		 *
		 * Keep in sync with getGhostOverlayBorderStyleCss() in
		 * src/plugins/global-settings/utils/block-layout-utils.js.
		 *
		 * @param mixed $buttons_and_icons Saved Global Buttons & Icons option.
		 * @return string
		 */
		public static function get_ghost_overlay_border_style_css( $buttons_and_icons ) {
			if ( ! is_array( $buttons_and_icons ) || empty( $buttons_and_icons['button-ghost-border-width'] ) ) {
				return '';
			}

			$ghost_button = ':where(.stk-has-design-system-buttons-and-icons) .stk-block:is(.stk-block-button, .stk-block-icon-button, .stk-block-pagination).is-style-ghost .stk-button';

			return $ghost_button . '{--stk-button-ghost-border-width:unset;border-width:0;border-style:none}'
				. $ghost_button . ':hover{--stk-button-ghost-border-width:unset;border-width:0;border-style:none}'
				. $ghost_button . '::before{border-style:solid}';
		}

		public function add_body_class_buttons_and_icons( $classes ) {
			$classes[] = 'stk-has-design-system-buttons-and-icons';
			return $classes;
		}

		public function migrate_buttons_and_icons_schema_changes( $old_version, $new_version ) {
			if ( empty( $old_version ) || version_compare( $old_version, "3.16.0", ">=" ) ) {
				return;
			}
			
			$option_name = 'stackable_global_buttons_and_icons';
			$settings = get_option( $option_name );

			if ( empty( $settings ) || ! is_array( $settings ) ) {
				return;
			}

			$number_to_string_properties = [
				'button-min-height',
				'button-icon-gap',
				'button-column-gap',
				'button-row-gap',
				'icon-list-row-gap',
			];

			$four_range_to_string_properties = [
				'button-padding',
				'icon-button-padding',
				'button-border-radius',
			];

			$updated = false;

			// Migrate number_properties to string_properties
			foreach ( $number_to_string_properties as $property ) {
				if ( isset( $settings[ $property ] ) && is_array( $settings[ $property ] ) ) {
					foreach ( $settings[ $property ] as $key => $value ) {
						if ( is_numeric( $value ) ) {
							$settings[ $property ][ $key ] = strval( $value );
							$updated = true;
						}
					}
				}
			}

			// Migrate four_range_properties to string_four_range_properties
			foreach ( $four_range_to_string_properties as $property ) {
				if ( isset( $settings[ $property ] ) && is_array( $settings[ $property ] ) ) {
					foreach ( $settings[ $property ] as $viewport => $sides ) {
						if ( is_array( $sides ) ) {
							foreach ( $sides as $side => $value ) {
								if ( is_numeric( $value ) ) {
									$settings[ $property ][ $viewport ][ $side ] = strval( $value );
									$updated = true;
								}
							}
						}
					}
				}
			}

			if ( $updated ) {
				update_option( $option_name, $settings );
			}
		}
	}

	new Stackable_Global_Buttons_And_Icons();
}
