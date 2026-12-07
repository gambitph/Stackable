<?php
/**
 * Frontend CSS: rule trimming, the color scheme flag, custom breakpoints,
 * CSS for injected content, and the legacy setting on install / upgrade.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class FrontendCssTest extends Stackable_TestCase {

	private $dir;
	private $original_wp_styles;
	private $had_wp_styles;

	protected function set_up() {
		parent::set_up();
		$this->had_wp_styles = array_key_exists( 'wp_styles', $GLOBALS );
		$this->original_wp_styles = $this->had_wp_styles ? $GLOBALS['wp_styles'] : null;
		Functions\when( 'is_admin' )->justReturn( false );
		Functions\when( 'wp_doing_ajax' )->justReturn( false );
		$this->require_plugin_file( 'src/frontend-css.php' );
		$this->require_plugin_file( 'src/init.php' );
		$this->dir = sys_get_temp_dir() . '/stk-frontend-css-' . uniqid();
		mkdir( $this->dir );
	}

	protected function tear_down() {
		array_map( 'unlink', glob( $this->dir . '/*' ) );
		rmdir( $this->dir );
		if ( $this->had_wp_styles ) {
			$GLOBALS['wp_styles'] = $this->original_wp_styles;
		} else {
			unset( $GLOBALS['wp_styles'] );
		}
		parent::tear_down();
	}

	/**
	 * Writes a stylesheet and its rule data (format of .config/frontend-css-rules.js).
	 */
	private function write( $css, $lines ) {
		file_put_contents( $this->dir . '/a.css', $css );
		file_put_contents( $this->dir . '/a.rules', implode( "\n", $lines ) . "\n" );
		return $this->dir . '/a.css';
	}

	public function test_condition_atoms() {
		$tokens = array( 'stk-a' => true, 'stk-b' => true );
		$this->assertTrue( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-a', $tokens, 0 ) );
		$this->assertTrue( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-a stk-b', $tokens, 0 ) );
		$this->assertFalse( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-a stk-c', $tokens, 0 ) );
		$this->assertTrue( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-c|stk-b', $tokens, 0 ) ); // :is() / :where()
		$this->assertFalse( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-c|stk-d', $tokens, 0 ) );
		$this->assertFalse( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-a #3', $tokens, 2 ) ); // nth-child(3) needs 3 columns
		$this->assertTrue( Stackable_Frontend_CSS_Rules::condition_matches( 'stk-a #3', $tokens, 3 ) );
	}

	public function test_subset_keeps_matching_selectors_in_order_and_media() {
		$sep = "\x1f";
		$path = $this->write( 'unused', array(
			"r\t\t\t.a\tcolor:red",
			"r\t\tstk-x\t.stk-x .y\tcolor:blue",
			"r\t(max-width:767px)\tstk-x\t.stk-x\tmargin:0",
			"r\t(max-width:767px)\tstk-z\t.stk-z\tmargin:1px",
			"r\t\tstk-z{$sep}stk-x\t.stk-z{$sep}.stk-x p\tpadding:0",
			"h\t\tstk-q{$sep}stk-x\t.stk-q::-moz-selection{$sep}.stk-x::selection\tcolor:red",
			"x\t\t\t\t@font-face{font-family:x}",
		) );
		$this->assertSame(
			'.a{color:red}.stk-x .y{color:blue}@media (max-width:767px){.stk-x{margin:0}}.stk-x p{padding:0}.stk-q::-moz-selection,.stk-x::selection{color:red}@font-face{font-family:x}',
			Stackable_Frontend_CSS_Rules::get_matching_css( $path, array( 'stk-x' => true ), 0 )
		);
		$this->assertSame( '.a{color:red}@font-face{font-family:x}', Stackable_Frontend_CSS_Rules::get_matching_css( $path, array(), 0 ) );
	}

	public function test_without_rule_data_the_whole_file_is_used() {
		file_put_contents( $this->dir . '/b.css', '.b{color:red}' );
		$this->assertSame( '.b{color:red}', Stackable_Frontend_CSS_Rules::get_matching_css( $this->dir . '/b.css', array(), 0 ) );
	}

	/**
	 * The color scheme flag is added when an element on the page can match
	 * the color scheme selector list. The HTML is never changed.
	 */
	public function test_color_scheme_flag_follows_the_selector_list() {
		$flag = Stackable_Frontend_CSS_Color_Schemes::FLAG;
		$with_flag = function( $classes ) {
			return Stackable_Frontend_CSS_Color_Schemes::add_flag( array_fill_keys( $classes, true ) );
		};

		$container = Stackable_Frontend_CSS_Color_Schemes::CONTAINER_WITH_BACKGROUND;

		// No color schemes.
		$this->assertArrayNotHasKey( $flag, $with_flag( array( 'stk-block', 'stk-block-background', 'stk-container', $container ) ) );
		// A default background / container scheme, but nothing it applies to.
		$this->assertArrayNotHasKey( $flag, $with_flag( array( 'stk--has-background-scheme', 'stk--has-container-scheme', 'stk-block' ) ) );
		// Only containers without a background (e.g. columns).
		$this->assertArrayNotHasKey( $flag, $with_flag( array( 'stk--has-container-scheme', 'stk-container', 'stk--no-background' ) ) );

		// [class*='stk--background-scheme'], [class*='stk--container-scheme']
		$this->assertArrayHasKey( $flag, $with_flag( array( 'stk-block', 'stk--background-scheme--scheme-default-2' ) ) );
		$this->assertArrayHasKey( $flag, $with_flag( array( 'stk-block', 'stk--container-scheme--scheme-default-3' ) ) );
		// .stk--has-base-scheme (the <body>)
		$this->assertArrayHasKey( $flag, $with_flag( array( 'stk--has-base-scheme' ) ) );
		// .stk--has-background-scheme .stk-block-background
		$this->assertArrayHasKey( $flag, $with_flag( array( 'stk--has-background-scheme', 'stk-block-background' ) ) );
		// .stk--has-container-scheme .stk-container:not(.stk--no-background)
		$this->assertArrayHasKey( $flag, $with_flag( array( 'stk--has-container-scheme', 'stk-container', $container ) ) );
	}

	public function test_containers_with_a_background_are_noted() {
		$container = Stackable_Frontend_CSS_Color_Schemes::CONTAINER_WITH_BACKGROUND;
		$page_classes = new ReflectionProperty( 'Stackable_Frontend_CSS_Page_Content', 'classes' );
		$page_classes->setAccessible( true );
		$page_classes->setValue( null, array() );

		Stackable_Frontend_CSS_Page_Content::add_classes_from_html( '<div class="stk-column-wrapper stk-container stk--no-background"></div><div class="stk-container-padding"></div>' );
		$this->assertArrayNotHasKey( $container, $page_classes->getValue() );
		Stackable_Frontend_CSS_Page_Content::add_classes_from_html( '<div class="stk-block-card__content stk-container stk-hover-parent"></div>' );
		$this->assertArrayHasKey( $container, $page_classes->getValue() );

		$page_classes->setValue( null, array() );
	}

	/**
	 * The .rules files make the color scheme rules depend on the flag, the
	 * CSS keeps the selector list.
	 */
	public function test_color_scheme_rules_need_the_flag() {
		$selector = ':where(' . Stackable_Frontend_CSS_Color_Schemes::SELECTORS . ') .stk-block-heading>h2';
		file_put_contents( $this->dir . '/s.rules', implode( "\t", array( 'r', '', 'stk-has-scheme stk-block-heading', $selector, 'color:var(--stk-heading-color)' ) ) . "\n" );
		file_put_contents( $this->dir . '/s.css', '' );
		$path = $this->dir . '/s.css';
		$this->assertSame( '', Stackable_Frontend_CSS_Rules::get_matching_css( $path, array( 'stk-block-heading' => true ), 0 ) );
		$this->assertSame(
			$selector . '{color:var(--stk-heading-color)}',
			Stackable_Frontend_CSS_Rules::get_matching_css( $path, Stackable_Frontend_CSS_Color_Schemes::add_flag( array( 'stk-block-heading' => true, 'stk--has-base-scheme' => true ) ), 0 )
		);
	}

	/**
	 * Custom breakpoints adjust the free stylesheets, but not the Premium
	 * ones: their media queries always used the default breakpoints.
	 */
	public function test_custom_breakpoints_adjust_free_stylesheets_only() {
		add_filter( 'stackable_frontend_css_has_custom_breakpoints', '__return_true' );
		add_filter( 'stackable_frontend_css', function( $css ) {
			return str_replace( '767px', '600px', $css );
		} );
		$css = '@media (max-width:767px){.a{x:1}}';
		$this->assertSame( '@media (max-width:600px){.a{x:1}}', Stackable_Frontend_CSS_Breakpoints::adjust_css( 'stk-block-card', $css ) );
		$this->assertSame( $css, Stackable_Frontend_CSS_Breakpoints::adjust_css( 'stk-block-card-premium', $css ) );
	}

	public function test_color_scheme_selectors_match_the_scss_list() {
		$scss = file_get_contents( dirname( __DIR__, 2 ) . '/src/styles/cssvars.scss' );
		$this->assertSame( 1, preg_match( '/\$stk-has-color-schemes-selector:(.*?);/s', $scss, $m ) );
		preg_match_all( '/"([^"]+)"/', $m[1], $items );
		$this->assertSame( implode( ',', $items[1] ), Stackable_Frontend_CSS_Color_Schemes::SELECTORS );
	}

	public function test_fresh_install_stores_the_flag_off_and_autoloaded() {
		$added = null;
		Functions\when( 'add_option' )->alias( function( $name, $value = '', $deprecated = '', $autoload = null ) use ( &$added ) {
			$added = array( $name, $value, $autoload );
			return true;
		} );
		Functions\expect( 'update_option' )->never();
		( new Stackable_Frontend_CSS() )->keep_legacy_loading_on_upgrade( '', '3.21.0' );
		$this->assertSame( array( 'stackable_use_legacy_frontend_css', '', true ), $added );
	}

	public function test_upgrade_from_an_older_version_turns_the_flag_on() {
		Functions\when( 'get_option' )->justReturn( false );
		Functions\when( 'plugin_dir_path' )->alias( function( $f ) { return trailingslashit( dirname( $f ) ); } );
		Functions\when( 'trailingslashit' )->alias( function( $s ) { return rtrim( $s, '/' ) . '/'; } );
		Functions\expect( 'update_option' )->once()->with( 'stackable_use_legacy_frontend_css', '1' );
		( new Stackable_Frontend_CSS() )->keep_legacy_loading_on_upgrade( '3.20.3', '3.21.0' );
		$this->assertTrue( true );
	}

	public function test_legacy_file_turns_the_new_loading_off_through_hooks() {
		Functions\when( 'is_admin' )->justReturn( false );
		Functions\when( 'wp_doing_ajax' )->justReturn( false );
		new Stackable_Frontend_CSS();
		$this->assertSame( 2, has_action( 'init', array( 'Stackable_Frontend_CSS', 'start' ) ) );
		$this->assertFalse( Stackable_Frontend_CSS_Stylesheets::uses_big_stylesheet() );

		// include, not require_once: the hooks are added again for this test.
		include STACKABLE_PLUGIN_DIR . 'src/deprecated/legacy-frontend-css.php';
		$this->assertFalse( has_action( 'init', array( 'Stackable_Frontend_CSS', 'start' ) ) );
		$this->assertTrue( Stackable_Frontend_CSS_Stylesheets::uses_big_stylesheet() );
		$this->assertSame( 'ugb-style-css', Stackable_Frontend_CSS_Stylesheets::get_block_style( 'stackable/heading' ) );
	}

	public function test_upgrade_keeps_a_flag_the_user_already_set() {
		Functions\when( 'get_option' )->justReturn( '' );
		Functions\expect( 'update_option' )->never();
		( new Stackable_Frontend_CSS() )->keep_legacy_loading_on_upgrade( '3.20.3', '3.21.0' );
		$this->assertTrue( true );
	}

	public function test_reprint_starts_at_the_first_new_rule() {
		$old = '.a{x:1}@media (max-width:767px){.b{x:2}.d{x:4}}.e{content:"}"}';
		$new = '.a{x:1}@media (max-width:767px){.b{x:2}.c{x:3}.d{x:4}}.e{content:"}"}.f{x:6}';
		// The media query with the new rule is printed whole, with everything after it.
		$this->assertSame( '@media (max-width:767px){.b{x:2}.c{x:3}.d{x:4}}.e{content:"}"}.f{x:6}', Stackable_Frontend_CSS_Printer::get_css_from_first_change( $old, $new ) );
		$this->assertSame( '.f{x:6}', Stackable_Frontend_CSS_Printer::get_css_from_first_change( '.a{x:1}.e{content:"}"}', '.a{x:1}.e{content:"}"}.f{x:6}' ) );
		$this->assertSame( '.b{x:2}', Stackable_Frontend_CSS_Printer::get_css_from_first_change( '.a{x:1}', '.a{x:1}.b{x:2}' ) );
		$this->assertSame( '.b{x:2}.a{x:1}', Stackable_Frontend_CSS_Printer::get_css_from_first_change( '.a{x:1}', '.b{x:2}.a{x:1}' ) );
	}

	public function test_global_body_classes_for_ajax_and_rest() {
		$this->require_plugin_file( 'src/plugins/global-settings/color-schemes/index.php' );
		$options = array();
		Functions\when( 'get_option' )->alias( function( $name, $default = false ) use ( &$options ) {
			return array_key_exists( $name, $options ) ? $options[ $name ] : $default;
		} );
		$this->assertSame( array(), Stackable_Frontend_CSS_Page_Content::get_global_body_classes() );
		$options = array(
			'stackable_global_spacing_and_borders' => array( 'container-padding' => array( 'desktop' => array( 'top' => 36 ) ) ),
			'stackable_global_buttons_and_icons' => array( 'button-padding' => array( 'desktop' => array( 'top' => 12 ) ) ),
			'stackable_global_color_scheme_generated_css' => ':root{--stk-text-color:#000}.stk-block-background{--stk-text-color:#111}',
		);
		$classes = Stackable_Frontend_CSS_Page_Content::get_global_body_classes();
		$this->assertContains( 'stk-has-design-system-spacing-and-borders', $classes );
		$this->assertContains( 'stk-has-design-system-buttons-and-icons', $classes );
		$this->assertContains( 'stk--has-base-scheme', $classes );
		$this->assertContains( 'stk--has-background-scheme', $classes );
		// The flag is only added to the page classes, never to the <body>.
		$this->assertNotContains( Stackable_Frontend_CSS_Color_Schemes::FLAG, $classes );
	}

	public function test_scope_css_for_injected_content() {
		$w = ':where(.stk-injected-content,.stk-injected-content *)';
		// Custom properties go only on the outermost injected elements, so
		// that their children inherit them (and block styles still win).
		$top = ' :where(.stk-injected-content)';
		$css = ':root{--a:1}body.stk--has-base-scheme{--b:2}.stk-block .stk-a>p,.stk-b:hover{color:red}'
			. '@media (max-width:767px){.stk-c::before{content:"{,}"}}'
			. '@keyframes k{from{opacity:0}to{opacity:1}}@font-face{font-family:f}'
			. ':where([class*=stk--background-scheme],.stk--has-base-scheme,.stk--has-background-scheme .stk-block-background) .stk-d:is(.a,.b) :not(.c){margin:0}.stk-e:after{x:y}';
		$this->assertSame(
			':where(:root)' . $top . '{--a:1}:where(body.stk--has-base-scheme)' . $top . '{--b:2}.stk-block .stk-a>p' . $w . ',.stk-b:hover' . $w . '{color:red}'
			. '@media (max-width:767px){.stk-c' . $w . '::before{content:"{,}"}}'
			. '@keyframes k{from{opacity:0}to{opacity:1}}@font-face{font-family:f}'
			. ':where([class*=stk--background-scheme],.stk--has-base-scheme,.stk--has-background-scheme .stk-block-background) .stk-d:is(.a,.b) :not(.c)' . $w . '{margin:0}.stk-e' . $w . ':after{x:y}'
			. ':where(:root)' . $top . '{--c:3}body.stk--anim-init .stk-f' . $w . '{x:y}',
			Stackable_Frontend_CSS_Injected_Content::scope_css( $css . '/* comment */:root{--c:3}body.stk--anim-init .stk-f{x:y}' )
		);
	}

	/**
	 * Native-only Design System CSS is the dummy ugb-style-css-nodep handle.
	 * WordPress should print that style itself. Combining it would also print
	 * the injected-block loader, which is only for pages with Stackable CSS.
	 */
	public function test_combine_styles_leaves_design_system_nodep_for_wordpress_on_native_only_pages() {
		$this->reset_printer();
		global $wp_styles;
		$wp_styles = $this->mock_styles();

		$handles = array( 'theme-style', 'ugb-style-css-nodep' );
		$this->assertSame( $handles, Stackable_Frontend_CSS_Printer::combine_styles( $handles ) );
		$this->assertSame( array(), $wp_styles->done );
	}

	/**
	 * After the shared stylesheet was already printed, a later print can be
	 * only extra block styles (ugb-style-css is already in $wp_styles->done).
	 * Those still have to be combined. Treating "no ugb-style-css in this
	 * print" as native-only would leave them as separate links, and
	 * enqueue_frontend_assets_for_content() would miss styles.
	 */
	public function test_combine_styles_still_combines_late_block_styles_after_the_block_stylesheet_was_printed() {
		$this->reset_printer();
		$this->stub_combine_styles_wordpress();
		global $wp_styles;
		$wp_styles = $this->mock_styles();

		$handles_prop = new ReflectionProperty( 'Stackable_Frontend_CSS_Printer', 'handles' );
		$handles_prop->setAccessible( true );
		$handles_prop->setValue( null, array( 'ugb-style-css', 'ugb-style-css-nodep' ) );

		$result = Stackable_Frontend_CSS_Printer::combine_styles( array( 'theme-style', 'stk-block-tabs' ) );
		$this->assertContains( 'theme-style', $result );
		$this->assertNotContains( 'stk-block-tabs', $result );
		$this->assertContains( 'stk-block-tabs', $wp_styles->done );
	}

	private function reset_printer() {
		$ref = new ReflectionClass( 'Stackable_Frontend_CSS_Printer' );
		foreach ( array(
			'handles' => array(),
			'printed_css' => '',
			'last_state' => '',
			'print_count' => 0,
			'first_print_in_head' => false,
			'injected_print_count' => 0,
		) as $name => $value ) {
			$prop = $ref->getProperty( $name );
			$prop->setAccessible( true );
			$prop->setValue( null, $value );
		}
	}

	private function mock_styles() {
		return new class() {
			public $done = array();
			public function get_data( $handle = '', $key = '' ) {
				if ( $key === Stackable_Frontend_CSS_Stylesheets::PRINT_ORDER_KEY && strpos( $handle, 'stk-block-' ) === 0 ) {
					return 100;
				}
				return false;
			}
		};
	}

	private function reset_page_content() {
		$ref = new ReflectionClass( 'Stackable_Frontend_CSS_Page_Content' );
		foreach ( array(
			'blocks' => array(),
			'classes' => array(),
			'max_columns' => 0,
			'content_captures' => array(),
			'printed_body_classes' => null,
			'body_classes' => null,
			'block_depth' => 0,
		) as $name => $value ) {
			$prop = $ref->getProperty( $name );
			$prop->setAccessible( true );
			$prop->setValue( null, $value );
		}
	}

	private function stub_combine_styles_wordpress() {
		Functions\when( 'plugin_dir_path' )->alias( function( $file ) {
			return rtrim( dirname( $file ), '/' ) . '/';
		} );
		Functions\when( 'wp_parse_args' )->alias( function( $args, $defaults = array() ) {
			return array_merge( $defaults, (array) $args );
		} );
		Functions\when( 'doing_action' )->justReturn( false );
		Functions\when( 'wp_register_style' )->justReturn( true );
		Functions\when( 'wp_add_inline_style' )->justReturn( true );
		if ( ! class_exists( 'Stackable_Init' ) ) {
			$this->require_plugin_file( 'src/init.php' );
		}
	}

	/**
	 * AJAX that renders blocks with do_blocks() never runs the_content, so
	 * no content capture is started. The blocks found while rendering are
	 * still the state injected CSS should use.
	 */
	public function test_blocks_found_without_a_content_capture_are_available_as_injected_css_state() {
		$this->reset_page_content();
		$this->assertNull( Stackable_Frontend_CSS_Page_Content::get_content_capture() );

		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/accordion --><div class="stk-block stk-block-accordion"></div>'
		);

		$state = Stackable_Frontend_CSS_Page_Content::get_state_snapshot();
		$this->assertArrayHasKey( 'accordion', $state['blocks'] );
		$this->assertArrayHasKey( 'stk-block-accordion', $state['classes'] );
	}

	public function test_content_capture_collects_blocks_classes_and_columns() {
		Stackable_Frontend_CSS_Page_Content::begin_content_capture();

		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/heading --><div class="stk-block stk-heading"></div><!-- wp:stackable/column --><!-- wp:stackable/column -->'
		);

		$content_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		$this->assertArrayHasKey( 'heading', $content_state['blocks'] );
		$this->assertArrayHasKey( 'column', $content_state['blocks'] );
		$this->assertArrayHasKey( 'stk-block', $content_state['classes'] );
		$this->assertArrayHasKey( 'stk-heading', $content_state['classes'] );
		$this->assertSame( 2, $content_state['max_columns'] );
		$this->assertNull( Stackable_Frontend_CSS_Page_Content::get_content_capture() );
	}

	public function test_nested_content_capture_propagates_state_to_parent() {
		Stackable_Frontend_CSS_Page_Content::begin_content_capture();

		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/heading --><div class="stk-heading"></div>'
		);

		Stackable_Frontend_CSS_Page_Content::begin_content_capture();

		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/image --><div class="stk-image"></div><!-- wp:stackable/column -->'
		);

		$child_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		$this->assertArrayHasKey( 'image', $child_state['blocks'] );
		$this->assertArrayNotHasKey( 'heading', $child_state['blocks'] );

		$parent_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		$this->assertArrayHasKey( 'heading', $parent_state['blocks'] );
		$this->assertArrayHasKey( 'image', $parent_state['blocks'] );
		$this->assertArrayHasKey( 'stk-heading', $parent_state['classes'] );
		$this->assertArrayHasKey( 'stk-image', $parent_state['classes'] );
		$this->assertSame( 1, $parent_state['max_columns'] );
	}

	public function test_separate_content_captures_are_independent() {
		Stackable_Frontend_CSS_Page_Content::begin_content_capture();

		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/heading --><div class="stk-heading"></div>'
		);

		$first_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		Stackable_Frontend_CSS_Page_Content::begin_content_capture();

		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/heading --><div class="stk-heading stk-second-post"></div>'
		);

		$second_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		$this->assertArrayHasKey( 'heading', $first_state['blocks'] );
		$this->assertArrayNotHasKey( 'stk-second-post', $first_state['classes'] );

		$this->assertArrayHasKey( 'heading', $second_state['blocks'] );
		$this->assertArrayHasKey( 'stk-second-post', $second_state['classes'] );
	}

	public function test_combined_css_is_scoped_to_each_content_capture() {
		$this->reset_printer();
		$this->reset_page_content();

		$css_path = $this->write(
			'.stk-heading{color:red}.stk-first-post{color:blue}.stk-second-post{color:green}',
			array(
				"r\t\tstk-heading\t.stk-heading\tcolor:red",
				"r\t\tstk-first-post\t.stk-first-post\tcolor:blue",
				"r\t\tstk-second-post\t.stk-second-post\tcolor:green",
			)
		);

		global $wp_styles;
		$wp_styles = new class( $css_path ) {
			public $done = array();
			public $registered = array();
			private $css_path;

			public function __construct( $css_path ) {
				$this->css_path = $css_path;
			}

			public function get_data( $handle = '', $key = '' ) {
				if ( $handle === 'stk-block-heading' && $key === Stackable_Frontend_CSS_Stylesheets::FILE_PATH_KEY ) {
					return $this->css_path;
				}

				if ( strpos( $handle, 'stk-block-' ) === 0 && $key === Stackable_Frontend_CSS_Stylesheets::PRINT_ORDER_KEY ) {
					return 100;
				}

				return false;
			}
		};

		// First post.
		Stackable_Frontend_CSS_Page_Content::begin_content_capture();
		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/heading --><div class="stk-heading stk-first-post"></div>'
		);
		$first_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		$first_css = Stackable_Frontend_CSS_Printer::get_combined_css(
			array( 'stk-block-heading' ),
			$first_state
		);

		// Second post uses the same block, but has different classes.
		Stackable_Frontend_CSS_Page_Content::begin_content_capture();
		Stackable_Frontend_CSS_Page_Content::add_known_content(
			'<!-- wp:stackable/heading --><div class="stk-heading stk-second-post"></div>'
		);
		$second_state = Stackable_Frontend_CSS_Page_Content::end_content_capture();

		$second_css = Stackable_Frontend_CSS_Printer::get_combined_css(
			array( 'stk-block-heading' ),
			$second_state
		);

		// Both posts must receive the shared Heading rule.
		$this->assertStringContainsString( '.stk-heading{color:red}', $first_css );
		$this->assertStringContainsString( '.stk-heading{color:red}', $second_css );

		// Each post must only receive rules matching its own classes.
		$this->assertStringContainsString( '.stk-first-post{color:blue}', $first_css );
		$this->assertStringNotContainsString( '.stk-first-post{color:blue}', $second_css );

		$this->assertStringContainsString( '.stk-second-post{color:green}', $second_css );
		$this->assertStringNotContainsString( '.stk-second-post{color:green}', $first_css );
	}
}
