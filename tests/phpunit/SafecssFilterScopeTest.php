<?php
/**
 * safecss_filter_attr_allow_css is scoped to style-engine calls.
 *
 * @package Stackable
 */

use Brain\Monkey\Functions;

class SafecssFilterScopeTest extends Stackable_TestCase {

	/**
	 * Filter callbacks grouped by tag.
	 *
	 * @var array
	 */
	protected $hooked = array();

	protected function set_up() {
		parent::set_up();
		$this->hooked = array();
		$this->stub_filters();
		$this->require_plugin_file( 'src/plugins/theme-block-style-inheritance/index.php' );
	}

	public function test_constructor_does_not_hook_safecss_globally() {
		$this->assertFalse( $this->is_hooked( 'safecss_filter_attr_allow_css' ) );
		new Stackable_Block_Style_Inheritance();
		$this->assertFalse( $this->is_hooked( 'safecss_filter_attr_allow_css' ) );
	}

	public function test_safecss_filter_is_only_active_during_generation() {
		$instance = new Stackable_Block_Style_Inheritance();
		$allow = array( $instance, 'allow_css' );

		$this->assertFalse( $this->is_hooked( 'safecss_filter_attr_allow_css', $allow ) );

		$during = false;
		$result = $instance->with_allowed_css( function() use ( $allow, &$during ) {
			$during = $this->is_hooked( 'safecss_filter_attr_allow_css', $allow );
			// color-mix() would otherwise be stripped by WordPress's CSS sanitizer.
			return apply_filters( 'safecss_filter_attr_allow_css', false, 'color-mix(in srgb, red 50%, blue)' );
		} );

		$this->assertTrue( $during );
		$this->assertTrue( $result );
		$this->assertFalse( $this->is_hooked( 'safecss_filter_attr_allow_css', $allow ) );
	}

	public function test_safecss_filter_is_removed_when_generation_throws() {
		$instance = new Stackable_Block_Style_Inheritance();
		$allow = array( $instance, 'allow_css' );

		try {
			$instance->with_allowed_css( function() {
				throw new Exception( 'style engine failed' );
			} );
			$this->fail( 'Expected exception was not thrown' );
		} catch ( Exception $e ) {
			$this->assertSame( 'style engine failed', $e->getMessage() );
		}

		$this->assertFalse( $this->is_hooked( 'safecss_filter_attr_allow_css', $allow ) );
	}

	public function test_get_declarations_allows_css_only_during_style_engine() {
		$instance = new Stackable_Block_Style_Inheritance();
		$allow = array( $instance, 'allow_css' );
		$during = false;

		Functions\when( 'wp_style_engine_get_styles' )->alias( function() use ( $allow, &$during ) {
			$during = $this->is_hooked( 'safecss_filter_attr_allow_css', $allow );
			return array(
				'declarations' => array(
					'color' => 'color-mix(in srgb, red 50%, blue)',
				),
			);
		} );

		$out = $instance->get_declarations(
			array(
				'elements' => array(
					'button' => array(),
				),
			),
			array(
				'button' => array(
					'selector' => '.stk-button',
					'declarations' => array(),
				),
			),
			'button',
			array( 'elements', 'button' )
		);

		$this->assertTrue( $during );
		$this->assertFalse( $this->is_hooked( 'safecss_filter_attr_allow_css', $allow ) );
		$this->assertSame( 'color-mix(in srgb, red 50%, blue)', $out['button']['declarations']['color'] );
	}

	/**
	 * add_filter / remove_filter / apply_filters that actually hook and unhook.
	 */
	protected function stub_filters() {
		$that = $this;
		Functions\when( 'add_filter' )->alias( function( $tag, $fn, $priority = 10, $accepted_args = 1 ) use ( $that ) {
			if ( ! isset( $that->hooked[ $tag ] ) ) {
				$that->hooked[ $tag ] = array();
			}
			$that->hooked[ $tag ][] = array(
				'fn' => $fn,
				'priority' => $priority,
			);
			return true;
		} );
		Functions\when( 'remove_filter' )->alias( function( $tag, $fn, $priority = 10 ) use ( $that ) {
			if ( empty( $that->hooked[ $tag ] ) ) {
				return false;
			}
			$that->hooked[ $tag ] = array_values( array_filter(
				$that->hooked[ $tag ],
				function( $hook ) use ( $fn, $priority ) {
					return ! ( $hook['priority'] === $priority && $hook['fn'] == $fn );
				}
			) );
			if ( empty( $that->hooked[ $tag ] ) ) {
				unset( $that->hooked[ $tag ] );
			}
			return true;
		} );
		Functions\when( 'apply_filters' )->alias( function( $tag, $value ) use ( $that ) {
			$args = func_get_args();
			array_shift( $args );
			if ( empty( $that->hooked[ $tag ] ) ) {
				return $value;
			}
			$hooks = $that->hooked[ $tag ];
			usort( $hooks, function( $a, $b ) {
				return $a['priority'] - $b['priority'];
			} );
			foreach ( $hooks as $hook ) {
				$value = call_user_func_array( $hook['fn'], $args );
				$args[0] = $value;
			}
			return $value;
		} );
	}

	/**
	 * @param string        $tag
	 * @param callable|null $fn
	 * @return bool
	 */
	protected function is_hooked( $tag, $fn = null ) {
		if ( empty( $this->hooked[ $tag ] ) ) {
			return false;
		}
		if ( null === $fn ) {
			return true;
		}
		foreach ( $this->hooked[ $tag ] as $hook ) {
			if ( $hook['fn'] == $fn ) {
				return true;
			}
		}
		return false;
	}
}
