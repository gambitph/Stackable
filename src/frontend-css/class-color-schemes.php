<?php
/**
 * Whether color schemes are used on the page.
 *
 * The color scheme rules start with a long list of selectors
 * ($stk-has-color-schemes-selector in src/styles/cssvars.scss), e.g.
 *
 *     :where([class*='stk--background-scheme'], ..., .stk--has-container-scheme .stk-container:not(.stk--no-background)) .stk-block p { ... }
 *
 * Attribute selectors like [class*='stk--background-scheme'] can't be
 * checked by class (see class-rules.php). So in the .rules files, that list
 * needs one flag instead: the stk-has-scheme "class". We add the flag to the
 * page classes when a color scheme is used on the page. The CSS and the HTML
 * stay the same, the browser matches the selector list like before.
 *
 * The check only looks at the classes on the page, not at where they are.
 * It can say yes when no element matches the list. That only prints some
 * color scheme CSS that matches nothing.
 *
 * @since 3.21.0
 */

// Exit if accessed directly.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'Stackable_Frontend_CSS_Color_Schemes' ) ) {

	class Stackable_Frontend_CSS_Color_Schemes {

		/**
		 * The page class that turns on the color scheme rules (the build uses
		 * the same name, see .config/frontend-css-rules.js). It's never
		 * added to the HTML.
		 */
		const FLAG = 'stk-has-scheme';

		/**
		 * The color scheme selector list. A test checks that it's the same
		 * as $stk-has-color-schemes-selector in src/styles/cssvars.scss.
		 */
		const SELECTORS = "[class*='stk--background-scheme'],[class*='stk--container-scheme'],.stk--has-base-scheme,.stk--has-background-scheme .stk-block-background,.stk--has-container-scheme .stk-container:not(.stk--no-background)";

		/**
		 * Added to the page classes when an element has .stk-container but
		 * not .stk--no-background (see Stackable_Frontend_CSS_Page_Content::add_classes_from_html()).
		 * Columns usually have .stk--no-background, so without this, a
		 * default container scheme would turn on the color scheme rules on
		 * almost every page.
		 */
		const CONTAINER_WITH_BACKGROUND = 'stk-container:not(.stk--no-background)';

		/**
		 * Adds the flag to the page classes if color schemes are used.
		 *
		 * @param array $classes The classes on the page (and the <body>), class => true.
		 * @return array
		 */
		public static function add_flag( $classes ) {
			if ( self::is_used( $classes ) ) {
				$classes[ self::FLAG ] = true;
			}
			return $classes;
		}

		/**
		 * Whether an element on the page can match the color scheme selector
		 * list. Each check is for one selector in the list.
		 *
		 * @param array $classes The classes on the page (and the <body>), class => true.
		 * @return bool
		 */
		public static function is_used( $classes ) {
			// .stk--has-base-scheme (the <body>)
			if ( isset( $classes['stk--has-base-scheme'] ) ) {
				return true;
			}
			// .stk--has-background-scheme .stk-block-background
			if ( isset( $classes['stk--has-background-scheme'] ) && isset( $classes['stk-block-background'] ) ) {
				return true;
			}
			// .stk--has-container-scheme .stk-container:not(.stk--no-background)
			if ( isset( $classes['stk--has-container-scheme'] ) && isset( $classes[ self::CONTAINER_WITH_BACKGROUND ] ) ) {
				return true;
			}
			// [class*='stk--background-scheme'], [class*='stk--container-scheme']
			foreach ( $classes as $class => $true ) {
				if ( strpos( $class, 'stk--background-scheme' ) !== false || strpos( $class, 'stk--container-scheme' ) !== false ) {
					return true;
				}
			}
			return false;
		}
	}
}
