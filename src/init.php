<?php
/**
 * Blocks Initializer
 *
 * Enqueue CSS/JS of all the blocks.
 *
 * @since 	0.1
 * @package Stackable
 */

// Exit if accessed directly.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'Stackable_Init' ) ) {
	class Stackable_Init {

		/**
		 * Holds the scripts which are already enqueued, to ensure we only do it once per script.
		 * @var Array
		 */
		public static $scripts_loaded = array();

		/**
		 * Enqueue the frontend scripts, ensures we only do it once.
		 *
		 * @var boolean
		 */
		public static $is_main_script_loaded = false;

		/**
		 * Add our hooks.
		 */
		function __construct() {
			// Only load the frontend scripts for now in the backend.  In the frontend,
			// we'll load these conditionally with `load_frontend_scripts_conditionally`
			if ( is_admin() ) {
				add_action( 'enqueue_block_editor_assets', array( $this, 'block_enqueue_frontend_assets' ) );
			}

			// Checks if a Stackable block is rendered in the frontend, then loads our scripts.
			if ( ! is_admin() ) {
				add_filter( 'render_block', array( $this, 'load_frontend_scripts_conditionally' ), 10, 2 );
				add_action( 'template_redirect', array( $this, 'load_frontend_scripts_conditionally_head' ) );
			}

			// Load our editor scripts.
			if ( is_admin() ) {
				add_action( 'enqueue_block_editor_assets', array( $this, 'register_block_editor_assets' ) );
			}
			add_action( 'enqueue_block_editor_assets', array( $this, 'register_block_editor_assets_admin' ) );

			if ( is_admin() ) {
				// Use enqueue_block_assets so it gets loaded in the editor's iframe <head> tag
				add_action( 'enqueue_block_assets', array( $this, 'enqueue_style_in_editor' ), 50 );
			}

			add_action( 'plugins_loaded', array( $this, 'load_plugin_textdomain' ) );

			add_action( 'wp_footer', array( $this, 'init_stackable_vars' ) );

			// Add the fallback values for the default block width and wide block width.
			// These are used for the inside "Content width" option of Columns.
			add_action( 'stackable_inline_styles', array( $this, 'add_block_widths' ) );
			add_action( 'stackable_inline_editor_styles', array( $this, 'add_block_widths' ) );

			// Add theme classes for compatibility detection.
			add_action( 'body_class', array( $this, 'add_body_class_theme_compatibility' ) );
			add_action( 'admin_body_class', array( $this, 'add_body_class_theme_compatibility' ) );

			// Allow users to force load the Stackable CSS
			add_action( 'wp_enqueue_scripts', array( $this, 'maybe_force_css_load' ) );

			// Design System CSS is attached to ugb-style-css-nodep, which is
			// otherwise loaded only when a Stackable block is present.
			add_action( 'wp_enqueue_scripts', array( $this, 'maybe_enqueue_design_system_for_native' ) );
		}

		/**
		 * Allow users to force load the Stackable CSS, this can be helpful if
		 * somehow the page fails to detect Stackable blocks and doesn't load
		 * the required stylesheets.
		 *
		 * @return void
		 */
		public function maybe_force_css_load() {
			if ( ! self::$is_main_script_loaded && apply_filters( 'stackable_force_css_load', false ) ) {
				self::block_enqueue_frontend_assets();
				self::$is_main_script_loaded = true;
			}
		}

		/**
		 * Load Design System CSS when typography "apply to" includes native
		 * WordPress blocks, even on pages with no Stackable block.
		 *
		 * Native blocks can live in templates, widgets, and theme parts, so
		 * detecting them in the post content is incomplete. This loads the
		 * small inline `ugb-style-css-nodep` handle on all frontend pages in
		 * that case, not the Stackable block stylesheet and not
		 * `ugb-style-css-design-system` (that file depends on the block
		 * stylesheet). Stackable-only apply-to keeps the existing
		 * load-on-Stackable-blocks behavior. Legacy frontend CSS loading
		 * (existing sites) skips this so native-only pages stay unchanged.
		 *
		 * @return void
		 */
		public function maybe_enqueue_design_system_for_native() {
			// Legacy and existing sites keep the old native-only page: no
			// Design System CSS unless a Stackable block is present. Only
			// new installs (legacy setting off) get the #3831 native load.
			if ( get_option( Stackable_Frontend_CSS::LEGACY_OPTION ) ) {
				return;
			}

			if ( self::$is_main_script_loaded || wp_style_is( 'ugb-style-css-nodep', 'enqueued' ) ) {
				return;
			}

			if ( ! self::design_system_applies_to_native_blocks() ) {
				return;
			}

			self::enqueue_design_system_styles();
		}

		/**
		 * Whether Global Typography "apply to" includes native WordPress blocks.
		 *
		 * @return boolean
		 */
		public static function design_system_applies_to_native_blocks() {
			if ( ! class_exists( 'Stackable_Global_Settings' ) ) {
				return false;
			}

			return Stackable_Global_Settings::get_apply_typography_to() !== 'blocks-stackable';
		}

		/**
		 * Register the Design System inline stylesheet. Safe to call more than
		 * once so a native-only page can load it, then a later Stackable block
		 * can still load the rest of the frontend assets.
		 *
		 * @return void
		 */
		public static function register_design_system_styles() {
			if ( wp_style_is( 'ugb-style-css-nodep', 'registered' ) ) {
				return;
			}

			wp_register_style( 'ugb-style-css-nodep', false );
			$inline_css = apply_filters( 'stackable_inline_styles_nodep', '' );
			if ( ! empty( $inline_css ) ) {
				wp_add_inline_style( 'ugb-style-css-nodep', trim( $inline_css ) );
			}
		}

		/**
		 * Enqueue Design System CSS without the Stackable block stylesheet.
		 *
		 * @return void
		 */
		public static function enqueue_design_system_styles() {
			self::register_design_system_styles();
			wp_enqueue_style( 'ugb-style-css-nodep' );

			// Spacing & Borders / Buttons & Icons enqueue this from the nodep
			// filter. It depends on ugb-style-css, so native-only pages must
			// not keep it.
			if ( ! wp_style_is( 'ugb-style-css', 'enqueued' ) ) {
				wp_dequeue_style( 'ugb-style-css-design-system' );
			}
		}

		/**
		 * Register block assets for both frontend + backend.
		 *
		 * @since 0.1
		 */
		public static function register_frontend_assets() {
			$files = Stackable_Frontend_CSS_Stylesheets::get_shared_style_files();
			$register = function( $handle, $deps ) use ( $files ) {
				$file = isset( $files[ $handle ] ) ? $files[ $handle ] : false;
				wp_register_style( $handle, $file ? plugins_url( $file, STACKABLE_FILE ) : false, $deps, STACKABLE_VERSION );
				if ( $file ) {
					// The frontend CSS reads the file to print the rules the page uses.
					Stackable_Frontend_CSS_Stylesheets::add_file_path( $handle, plugin_dir_path( STACKABLE_FILE ) . $file );
				}
			};

			// Frontend shared styles. The block styles are registered in
			// Stackable_Frontend_CSS_Block_Styles and are loaded only for rendered blocks.
			$register( 'ugb-style-css', apply_filters( 'stackable_frontend_css_dependencies', array() ) );

			// Shared styles that are only loaded if used (color schemes,
			// design system, theme compatibility).
			$register( 'ugb-style-css-color-schemes', array( 'ugb-style-css' ) );
			$register( 'ugb-style-css-design-system', array( 'ugb-style-css' ) );
			$register( 'ugb-style-css-theme', array( 'ugb-style-css' ) );

			// Frtonend only inline styles.
			if ( ! is_admin() ) {
				$inline_css = apply_filters( 'stackable_inline_styles', '' );
				if ( ! empty( $inline_css ) ) {
					wp_add_inline_style( 'ugb-style-css', $inline_css );
				}
			}

			// Frontend shared styles (responsive).
			$register( 'ugb-style-css-responsive', array( 'ugb-style-css' ) );
			wp_enqueue_style( 'ugb-style-css-responsive' );

			if ( ! is_admin() ) {
				wp_register_script( 'ugb-block-frontend-js', null, [], STACKABLE_VERSION );
			}

			self::register_design_system_styles();

			// Register inline frontend styles for theme.json block style inheritance
			wp_register_style( 'ugb-block-style-inheritance-nodep', false );
			$block_style_inline_css = apply_filters( 'stackable_block_style_inheritance_inline_styles_nodep', '' );
			if ( ! empty( $block_style_inline_css ) ) {
				wp_add_inline_style( 'ugb-block-style-inheritance-nodep', $block_style_inline_css );
			}

			// This is needed for the translation strings in our UI.
			if ( is_admin() ) {
				stackable_load_js_translations();
			}

			// Frontend only scripts.
			// if ( ! is_admin() ) {
			// 	wp_register_script(
			// 		'ugb-block-frontend-js',
			// 		plugins_url( 'dist/frontend_blocks.js', STACKABLE_FILE ),
			// 		apply_filters( 'stackable_frontend_js_dependencies', array() ),
			// 		STACKABLE_VERSION
			// 	);

			// 	wp_localize_script( 'ugb-block-frontend-js', 'stackable', array(
			// 		'restUrl' => get_rest_url(),
			// 	) );
			// }
		}

		/**
		 * Register styles before WordPress collects assets for the editor iframe.
		 * The Site Editor collects iframe assets before it fires
		 * `enqueue_block_editor_assets`, unlike the normal post editor.
		 *
		 * @return void
		 */
		public function register_block_editor_styles() {
			// Preserve any inline CSS already attached when this is called a second time.
			if ( wp_style_is( 'ugb-block-editor-css', 'registered' ) ) {
				return;
			}

			wp_register_style(
				'ugb-block-editor-css',
				plugins_url( 'dist/editor_blocks.css', STACKABLE_FILE ),
				apply_filters( 'stackable_editor_css_dependencies', array( 'wp-edit-blocks' ) ),
				STACKABLE_VERSION
			);

			$inline_css = apply_filters( 'stackable_inline_editor_styles', '' );
			if ( ! empty( $inline_css ) ) {
				wp_add_inline_style( 'ugb-block-editor-css', $inline_css );
			}
		}

		/**
		 * This is an earlier conditional css loader in the frontend so that we
		 * can load the frontend styles in the head. This is to prevent CLS.
		 *
		 * This is a newer implementation of the
		 * load_frontend_scripts_conditionally function. We don't remove the old
		 * one to keep it as a fallback.
		 *
		 * @return void
		 *
		 * @since 3.0.7
		 */
		public function load_frontend_scripts_conditionally_head() {
			// Only do this in the frontend.
			if ( self::$is_main_script_loaded ) {
				return;
			}

			$stackable_content = '';

			// Only do this for singular posts.
			$post_id = get_the_ID();
			if ( is_singular() && ! empty( $post_id ) ) {
				global $post;
				if ( ! empty( $post ) && ! empty( $post->post_content ) ) {
					// Check if we have a stackable block in the content.
					if (
						stripos( $post->post_content, '<!-- wp:stackable/' ) !==  false ||
						stripos( $post->post_content, 'stk-highlight' ) !==  false
					) {
						// Enqueue our main scripts and styles.
						self::block_enqueue_frontend_assets();
						self::$is_main_script_loaded = true;

						$stackable_content = $post->post_content;
					}
				}
			}

			/**
			 * Fires after the post content was checked for Stackable blocks,
			 * before the <head> is printed. The frontend CSS loading uses
			 * it to load the styles of these blocks in the <head> (see
			 * Stackable_Frontend_CSS_Block_Styles::enqueue_head_block_styles()).
			 *
			 * @since 3.21.0
			 *
			 * @param string $stackable_content The post content if it has
			 *                                  Stackable blocks, or ''.
			 */
			do_action( 'stackable_frontend_head_content_checked', $stackable_content );
		}

		/**
		 * This is the original implementation of the conditional css loading in
		 * the frontend. This checks each block to see whether it's a Stackable
		 * block or a feature, then loads the CSS and JS conditionally.
		 *
		 * This works, but it also loads the CSS inside the body tag and
		 * introduces CLS.
		 *
		 * $this->load_frontend_scripts_conditionally_head was created to
		 * address the CLS issue.
		 *
		 * @param string $block_content The block content.
		 * @param Array $block The block object.
		 *
		 * @return string output block
		 */
		public function load_frontend_scripts_conditionally( $block_content, $block ) {
			if ( $block_content === null ) {
				$block_content = "";
			}

			// Load our main frontend scripts if there's a Stackable block
			// loaded in the frontend.
			if ( ! self::$is_main_script_loaded && ! is_admin() ) {
				if ( strpos( $block_content, '<!-- wp:stackable/' ) !== false ||
					strpos( $block_content, 'stk-highlight' ) !== false
				) {
					self::block_enqueue_frontend_assets();
					self::$is_main_script_loaded = true;
				}
			}

			// Only do this for Stackable blocks.
			if ( ! isset( $block['blockName'] ) || strpos( $block['blockName'], 'stackable/' ) === false ) {
				return $block_content;
			}

			// Load our main frontend scripts if not yet loaded.
			if ( ! self::$is_main_script_loaded && ! is_admin() ) {
				self::block_enqueue_frontend_assets();
				self::$is_main_script_loaded = true;
			}

			// Do not enqueue if the block content is empty (e.g. due to conditional display)
			if ( $block_content !== '' ) {
				self::enqueue_block_script( $block['blockName'] );
			}

			// Check whether the current block needs to enqueue some scripts.
			// This gets called across all the blocks.
			do_action( 'stackable/enqueue_scripts', $block_content );

			return $block_content;
		}

		/**
		 * Enqueue frontend scripts and styles.
		 *
		 * @since 2.17.2
		 */
		public static function block_enqueue_frontend_assets() {
			self::register_frontend_assets();
			wp_enqueue_style( 'ugb-style-css' );
			if ( is_frontend() ) {
				wp_enqueue_style( 'ugb-block-style-inheritance-nodep' );
			}
			wp_enqueue_style( 'ugb-style-css-nodep' );
			if ( is_frontend() ) {
				wp_enqueue_style( 'ugb-style-css-theme' );
			}
			wp_enqueue_script( 'ugb-block-frontend-js' );
			do_action( 'stackable_block_enqueue_frontend_assets' );
		}

		/**
		 * Enqueue frontend scripts and styles for a given post content.
		 *
		 * @param string $post_content The post content.
		 * @return void
		 */
		public static function enqueue_frontend_assets_for_content( $post_content ) {
			// If a Stackable block is present in the post content, enqueue the frontend assets.
			if ( ! self::$is_main_script_loaded && ! is_admin() ) {
				if ( stripos( $post_content, '<!-- wp:stackable/' ) !==  false ) {
					self::block_enqueue_frontend_assets();
					self::$is_main_script_loaded = true;
				}
			}

			// Load the script of each Stackable block in the content.
			foreach ( self::get_block_names_in_content( $post_content ) as $block_name ) {
				self::enqueue_block_script( $block_name );
			}

			// Check whether the current block needs to enqueue some scripts.
			// This gets called across all the blocks.
			do_action( 'stackable/enqueue_scripts', $post_content );

			/**
			 * Fires after the scripts of the blocks in some content were
			 * loaded. The frontend CSS loading uses it to load the CSS of
			 * these blocks too (see
			 * Stackable_Frontend_CSS_Block_Styles::enqueue_content_block_styles()).
			 *
			 * @since 3.21.0
			 *
			 * @param string $post_content The content.
			 */
			do_action( 'stackable_frontend_assets_for_content', $post_content );
		}

		/**
		 * Loads the script of a Stackable block (if it has one), once.
		 *
		 * @param string $block_name e.g. stackable/tabs
		 */
		public static function enqueue_block_script( $block_name ) {
			if ( isset( self::$scripts_loaded[ $block_name ] ) ) {
				return;
			}
			self::$scripts_loaded[ $block_name ] = true;
			// e.g. stackable/tabs/enqueue_scripts
			do_action( $block_name . '/enqueue_scripts' );
		}

		/**
		 * The Stackable block names in some block markup. The scripts and the
		 * styles of these blocks are loaded.
		 *
		 * @param string $content Block markup, e.g. the post content.
		 * @return array e.g. [ 'stackable/heading', 'stackable/columns' ]
		 */
		public static function get_block_names_in_content( $content ) {
			if ( ! is_string( $content ) || ! preg_match_all( '/<!-- wp:stackable\/([a-z0-9-]+)/', $content, $matches ) ) {
				return array();
			}
			$block_names = array();
			foreach ( $matches[1] as $name ) {
				// "<!-- wp:stackable/icon-list-" is the start of
				// "stackable/icon-list-item", not a block.
				$block_names[] = 'stackable/' . rtrim( $name, '-' );
			}
			return array_values( array_unique( $block_names ) );
		}

		/**
		 * Enqueue CodeMirror separately. This originally was enqueued in
		 * `register_block_editor_assets`, but we want to enqueue this only when
		 * Gutenberg is loaded. Other plugins may use CodeMirror in other parts
		 * of the admin, and us enqueuing it may interfere with how their plugin
		 * works.
		 *
		 * @since 3.2.0
		 */
		public function register_block_editor_assets_admin() {
			// Frontend block editors may fire this hook without loading the admin screen API.
			if ( ! function_exists( 'get_current_screen' ) ) {
				return;
			}

			$current_screen = get_current_screen();
			if ( $current_screen && $current_screen->is_block_editor() ) {
				// Enqueue CodeMirror for Custom CSS.
				wp_enqueue_code_editor( array(
					'type' => 'text/css', // @see https://developer.wordpress.org/reference/functions/wp_get_code_editor_settings/
					'codemirror' => array(
						'indentUnit' => 2,
						'tabSize' => 2,
					),
				) );
			}
		}

		/**
		 * Enqueue block assets for backend editor.
		 *
		 * @since 0.1
		 */
		public function register_block_editor_assets() {
			// STK API.
			wp_register_script(
				'ugb-stk',
				plugins_url( 'dist/stk.js', STACKABLE_FILE ),
				// wp-util for wp.ajax.
				// wp-plugins & wp-edit-post for Gutenberg plugins.
				array( 'code-editor', 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-api-fetch', 'wp-util', 'wp-plugins', 'wp-i18n', 'lodash' ),
				STACKABLE_VERSION
			);

			// Backend editor scripts: blocks.
			wp_register_script(
				'ugb-block-js',
				plugins_url( 'dist/editor_blocks.js', STACKABLE_FILE ),
				// Depend on the window.stk API.
				apply_filters( 'stackable_editor_js_dependencies', array( 'ugb-stk' ) ),
				STACKABLE_VERSION
			);

			// Add translations.
			wp_set_script_translations( 'ugb-stk', STACKABLE_I18N );
			wp_set_script_translations( 'ugb-block-js', STACKABLE_I18N );

			// Keep the normal post editor on the same CSS registration path.
			$this->register_block_editor_styles();

			$version_parts = explode( '-', STACKABLE_VERSION );

			global $content_width;
			global $wp_version;
			$args = apply_filters( 'stackable_localize_script', array(
				'srcUrl' => untrailingslashit( plugins_url( '/', STACKABLE_FILE ) ),
				'homeUrl' => home_url(),
				'contentWidth' => isset( $content_width ) ? $content_width : 900,
				'i18n' => STACKABLE_I18N,
				'nonce' => wp_create_nonce( 'stackable' ),
				'devMode' => defined( 'WP_ENV' ) ? WP_ENV === 'development' : false,
				'cdnUrl' => class_exists( 'Stackable_Design_Library' ) ? untrailingslashit( Stackable_Design_Library::get_cdn_url() ) : STACKABLE_DESIGN_LIBRARY_URL,
				'currentTheme' => esc_html( get_template() ),
				'settingsUrl' => admin_url( 'admin.php?page=stackable-settings' ),
				'version' => array_shift( $version_parts ),
				'wpVersion' => ! empty( $wp_version ) ? preg_replace( '/-.*/', '', $wp_version ) : $wp_version, // Ensure semver, strip out after dash
				'adminUrl' => admin_url(),
				'ajaxUrl' => admin_url('admin-ajax.php'),

				// Fonts.
				'locale' => get_locale(),

				// Overridable default primary color for buttons and other blocks.
				'primaryColor' => get_theme_mod( 's_primary_color', '#2091e1' ),

				// Premium related variables.
				'isPro' => STACKABLE_BUILD === 'premium' && sugb_fs()->can_use_premium_code(),
				'showProNotice' => stackable_should_show_pro_notices(),
				'pricingURL' => 'https://wpstackable.com/premium/?utm_source=wp-settings&utm_campaign=gopremium&utm_medium=wp-dashboard',
				'planName' => STACKABLE_BUILD === 'free' ? '' :
							( sugb_fs()->is_plan( 'starter', true ) ? 'starter' :
								( sugb_fs()->is_plan( 'professional', true ) ? 'professional' : 'business' ) ),

				// Icons.
				'fontAwesomeSearchProIcons' => apply_filters( 'stackable_search_fontawesome_pro_icons', false ),

				// Editor settings.
				'settings' => apply_filters( 'stackable_js_settings', array() ),
				'isContentOnlyMode' => apply_filters( 'stackable_editor_role_is_content_only', false ),
				'blockCategoryIndex' => apply_filters( 'stackable_block_category_index', 0 ),
			) );
			wp_localize_script( 'wp-blocks', 'stackable', $args );
		}

		// Ensure that block style inheritance styles comes after the editor block styles.
		function enqueue_style_in_editor() {
			// The Site Editor reaches this hook while WordPress is collecting iframe assets,
			// before `enqueue_block_editor_assets` has registered Stackable's styles.
			// This also enqueues the responsive stylesheet, which depends on the base stylesheet.
			self::register_frontend_assets();
			$this->register_block_editor_styles();

			wp_enqueue_style( 'ugb-block-editor-css' );
			wp_enqueue_style( 'ugb-block-style-inheritance-nodep' );
		}

		/**
		 * Gets the default/center and wide block widths from the theme if
		 * possible. We need this so our "Content Width" option can be
		 * consistent with what the theme uses.
		 *
		 * @param String $css
		 * @return String The CSS to print out in the frontend.
		 */
		public function add_block_widths( $css ) {
			$width_default = '';
			$width_wide = '';

			// Check the theme.json file if we have any block sizes set.
			// @see https://developer.wordpress.org/block-editor/how-to-guides/themes/theme-json/#styles
			if ( class_exists( 'WP_Theme_JSON_Resolver_Gutenberg' ) ) {
				$settings = WP_Theme_JSON_Resolver_Gutenberg::get_merged_data()->get_settings();
				if ( ! empty( $settings ) && array_key_exists( 'layout', $settings ) ) {
					$layout = $settings['layout'];
					if ( ! empty( $layout ) ) {
						if ( array_key_exists( 'contentSize', $layout ) ) {
							$width_default = $layout['contentSize'];
						}
						if ( array_key_exists( 'wideSize', $layout ) ) {
							$width_wide = $layout['wideSize'];
						}
					}
				}
			}

			// The old way for themes to specify the contents are through
			// $content_width, we can use this for the default block width.
			global $content_width;
			if ( empty( $width_default ) && ! empty( $content_width ) ) {
				$width_default = $content_width;
			}

			// Add the CSS to the frontend.
			if ( ! empty( $width_default ) || ! empty( $width_wide ) ) {
				$css .= ':root {';
				if ( ! empty( $width_default ) ) {
					$width_default .= is_numeric( $width_default ) ? 'px' : '';
					$css .= '--stk-block-width-default-detected: ' . esc_attr( $width_default ) . ';';
				}
				if ( ! empty( $width_wide ) ) {
					$width_wide .= is_numeric( $width_wide ) ? 'px' : '';
					$css .= '--stk-block-width-wide-detected: ' . esc_attr( $width_wide ) . ';';
				}
				$css .= '}';
			}

			return $css;
		}

		/**
		 * Adds a class that denotes the current theme, so we can add CSS to
		 * make our blocks look better.
		 */
		public function add_body_class_theme_compatibility( $classes ) {
			// admin_body_class provides a space-separated-string, body_class
			// provides an array. Let's support both.
			$convert_to_string = is_string( $classes );
			if ( $convert_to_string ) {
				$classes = explode( ' ', $classes );
			}

			$classes = array_merge( $classes, self::get_theme_compatibility_classes() );

			return $convert_to_string ? implode( ' ', $classes ) : $classes;
		}

		/**
		 * The theme compatibility class of the current theme.
		 *
		 * @return array
		 */
		public static function get_theme_compatibility_classes() {
			$classes = array();
			if ( defined( 'ASTRA_THEME_VERSION' ) ) {
				$classes[] = 'stk--is-astra-theme';
			} else if ( class_exists( 'Blocksy_Translations_Manager' ) ) {
				$classes[] = 'stk--is-blocksy-theme';
			} else if ( defined( 'NEVE_VERSION' ) ) {
				$classes[] = 'stk--is-neve-theme';
			} else if ( defined( 'KADENCE_VERSION' ) ) {
				$classes[] = 'stk--is-kadence-theme';
			} else if ( class_exists( 'Storefront' ) ) {
				$classes[] = 'stk--is-storefront-theme';
			} else if ( function_exists( 'twenty_twenty_one_setup' ) ) {
				$classes[] = 'stk--is-twentytwentyone-theme';
			} else if ( function_exists( 'twentytwentytwo_support' ) ) {
				$classes[] = 'stk--is-twentytwentytwo-theme';
			} else if ( function_exists( 'twentytwentyfive_post_format_setup' ) ) {
				$classes[] = 'stk--is-twentytwentyfive-theme';
			} else if ( function_exists( 'hello_elementor_setup' ) ) { // Taken from https://github.com/elementor/hello-theme/blob/master/functions.php
				$classes[] = 'stk--is-helloelementor-theme';
			} else if ( function_exists( 'tove_setup' ) ) {
				$classes[] = 'stk--is-tove-theme';
			}

			return $classes;
		}

		/**
		 * Translations.
		 */
		public function load_plugin_textdomain() {
			load_plugin_textdomain( 'stackable-ultimate-gutenberg-blocks' );
		}

		/**
		 * Adds the stackable object with frontend constants if needed.
		 *
		 * @return void
		 */
		public function init_stackable_vars() {
			$args = apply_filters( 'stackable_localize_frontend_script', array() );
			if ( ! empty( $args ) ) {
				echo '<script>stackable = ' . json_encode( $args ) . '</script>';
			}
		}
	}

	new Stackable_init();
}

if ( ! function_exists( 'stackable_load_js_translations' ) ) {
	/**
	 * Loads the translation strings used by our JS scripts. This should be
	 * called when a JS script is enqueued in the admin.
	 *
	 * The translation-strings.js file is an automatically generated file
	 * containing translatable strings located in all our block.json files
	 * (since this is not yet done by WordPress) and our other JS files.
	 *
	 * @return void
	 */
	function stackable_load_js_translations() {
		wp_enqueue_script( 'stackable-strings', plugins_url( 'dist/translation-strings.js', STACKABLE_FILE ), array(), STACKABLE_VERSION );
		wp_set_script_translations( 'stackable-strings', STACKABLE_I18N );
	}
}

// Adds a special class to the body tag, to indicate we can now run
// hover transitions and other effects.
if ( ! function_exists( 'stackable_init_animations' ) ) {
	function stackable_init_animations() {
		echo '<script>requestAnimationFrame(() => document.body.classList.add( "stk--anim-init" ))</script>';
	}
}

if ( ! function_exists( 'stackable_check_block_animation' ) ) {

	function stackable_css_has_hover_effects_or_animation( $css_string ) {
		if ( strpos( $css_string, ':hover' ) !== false || // Hover effects
			 strpos( $css_string, '--entrance-' ) !== false || // Entrance animations
			 strpos( $css_string, 'stk-anim' ) !== false || // Scroll animations
			 strpos( $css_string, '--stk-tran' ) !== false || // Transition duration
			 strpos( $css_string, 'stk-entrance' ) !== false || // Entrance class
			strpos( $css_string, '-hover' ) !== false // has CSS custom property for hover effects
		) {
			return true;
		}
		return false;
	}

	function stackable_check_block_animation( $block_content, $block ) {
		if ( ! isset( $block['blockName'] ) || strpos( $block['blockName'], 'stackable/' ) === false ) {
			return $block_content;
		}

		if ( stackable_css_has_hover_effects_or_animation( $block_content )	) {
			// Adds a special class to the body tag, to indicate we can now run animations.
			add_action( 'wp_footer', 'stackable_init_animations' );
			remove_filter( 'render_block', 'stackable_check_block_animation', 10, 2 );
		}

		return $block_content;
	}

	function stackable_check_block_animation_on_global_styles( $css ) {
		if ( stackable_css_has_hover_effects_or_animation( $css )	) {
			// Adds a special class to the body tag, to indicate we can now run animations.
			add_action( 'wp_footer', 'stackable_init_animations' );
		}

		return $css;
	}

	if ( is_frontend() ) {
		add_filter( 'render_block', 'stackable_check_block_animation', 1, 2 );
		add_filter( 'stackable_frontend_css', 'stackable_check_block_animation_on_global_styles', 999 );
	}
}
