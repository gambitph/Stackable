<?php
/**
 * Must-use plugin for Stackable Playwright e2e tests.
 *
 * - Registers post meta used by Dynamic Content tests so it can be set via REST.
 * - Mocks Design Library CDN responses so free/premium suites do not depend on
 *   outbound network to stackable-files.pages.dev.
 *
 * Mounted by playwright.config.js and playwright.premium.config.js into
 * Playground as `wp-content/mu-plugins/stackable-e2e.php`.
 *
 * Fixtures live under the mounted plugin tree:
 * `wp-content/plugins/stackable/e2e/config/fixtures/`.
 */

add_action( 'init', function() {
	register_post_meta( 'post', 'stk_e2e_dc_meta', array(
		'type' => 'string',
		'single' => true,
		'show_in_rest' => true,
		'auth_callback' => function() {
			return current_user_can( 'edit_posts' );
		},
	) );
} );

/**
 * Serve local Design Library fixtures instead of hitting the CDN.
 *
 * Matches `library-v4/library.json` and `library-v4/pages.json` requests from
 * `Stackable_Design_Library::get_design_library_from_cloud()`.
 *
 * @param false|array|WP_Error $preempt
 * @param array                $args
 * @param string               $url
 * @return false|array
 */
add_filter( 'pre_http_request', function( $preempt, $args, $url ) {
	if ( false !== $preempt ) {
		return $preempt;
	}

	$fixture_file = null;
	if ( false !== strpos( $url, 'library-v4/library.json' ) ) {
		$fixture_file = 'design-library-patterns.json';
	} elseif ( false !== strpos( $url, 'library-v4/pages.json' ) ) {
		$fixture_file = 'design-library-pages.json';
	}

	if ( ! $fixture_file ) {
		return $preempt;
	}

	$fixture_path = WP_PLUGIN_DIR . '/stackable/e2e/config/fixtures/' . $fixture_file;
	if ( ! is_readable( $fixture_path ) ) {
		return $preempt;
	}

	$body = file_get_contents( $fixture_path );
	if ( false === $body || '' === $body ) {
		return $preempt;
	}

	return array(
		'headers'  => array(
			'content-type' => 'application/json',
		),
		'body'     => $body,
		'response' => array(
			'code'    => 200,
			'message' => 'OK',
		),
		'cookies'  => array(),
		'filename' => null,
	);
}, 10, 3 );

/**
 * Verify oversized Stackable options remain retrievable after cache priming.
 */
add_action('rest_api_init', function() {
	register_rest_route(
		'stackable-test/v1',
		'/oversized-option',
		array(
			'methods'             => 'GET',
			'permission_callback' => function() {
				return current_user_can( 'manage_options' );
			},
			'callback'            => function() {
				$option_name  = 'stackable_test_oversized_option';
				$option_value = str_repeat( 'x', 100001 );

				try {
					// Remove leftovers from a previously interrupted test.
					delete_option( $option_name );

					if ( ! add_option( $option_name, $option_value, '', false ) ) {
						return new WP_Error(
							'stackable_option_test_failed',
							'Could not create the oversized test option.',
							array( 'status' => 500 )
						);
					}

					// Ensure retrieval cannot succeed from an existing cache entry.
					wp_cache_delete( $option_name, 'options' );

					stackable_prime_option_caches();

					$primed_map_contains_option = isset(
						$GLOBALS['stackable_primed_option_names'][ $option_name ]
					);

					$payload_was_cached = false !== wp_cache_get(
							$option_name,
							'options'
						);

					$retrieved_value = get_option( $option_name );

					return array(
						'primed_map_contains_option' => $primed_map_contains_option,
						'payload_was_cached'         => $payload_was_cached,
						'retrieval_matches'          => $retrieved_value === $option_value,
						'retrieved_type'             => gettype( $retrieved_value ),
						'retrieved_length'           => is_string( $retrieved_value )
							? strlen( $retrieved_value )
							: null,
					);
				} finally {
					// Do not leave test data in the WordPress database.
					delete_option( $option_name );
				}
			},
		)
	);
});
