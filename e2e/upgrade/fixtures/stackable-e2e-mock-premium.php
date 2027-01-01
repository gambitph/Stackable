<?php
/**
 * E2E-only must-use plugin (premium Playground suite and e2e/perf).
 *
 * 1. Pretends a Premium license is activated, without a real license key or
 *    a network call, so `sugb_fs()->can_use_premium_code()` is true.
 * 2. Optionally pretends a DC integration plugin is present so frontend
 *    rendering takes the integration-lookup path (auto-detected meta e2e).
 *
 * Mounted only by playwright.premium.config.js and e2e/perf - never shipped
 * in free zips and not loaded by production premium runtime.
 *
 * Product code stays on `sugb_fs()->can_use_premium_code()` with no Stackable
 * bypass helper or filter.
 */

/**
 * A fake activated license, in the same shape that
 * Stackable_Freemius_License saves in the `stackable_license` option.
 * The license never expires and has the highest plan.
 *
 * @return array
 */
function stackable_e2e_mock_license() {
	return array(
		'license_key' => 'sk_e2e_mock_license_key',
		'uid' => md5( 'stackable-e2e' ),
		'install_id' => '1',
		'install_public_key' => '',
		'install_secret_key' => '',
		'plan_name' => 'business',
		'expiration' => null,
		'is_cancelled' => false,
		'is_block_features' => true,
		'is_whitelabeled' => false,
		'site_url' => home_url(),
	);
}
// Network activated plugins save the license as a network option.
add_filter( 'pre_option_stackable_license', 'stackable_e2e_mock_license' );
add_filter( 'pre_site_option_stackable_license', 'stackable_e2e_mock_license' );

/**
 * When enabled, `has_dc_integration_plugins()` is true because
 * `acf_get_field_groups` exists. Frontend DC then looks up integration
 * metadata and, without the #409 fallback, skips auto-detected meta.
 */
add_action( 'plugins_loaded', function() {
	if ( ! get_option( 'stk_e2e_simulate_dc_integration' ) ) {
		return;
	}

	if ( ! function_exists( 'acf_get_field_groups' ) ) {
		/**
		 * Empty ACF field-group list. Enough to trip the integration lookup
		 * without loading ACF.
		 *
		 * @return array
		 */
		function acf_get_field_groups() {
			return array();
		}
	}
}, 1 );

add_action( 'rest_api_init', function() {
	register_rest_route( 'stk-e2e/v1', '/simulate-dc-integration', array(
		'methods' => 'POST',
		'permission_callback' => function() {
			return current_user_can( 'manage_options' );
		},
		'args' => array(
			'enabled' => array(
				'required' => true,
				'sanitize_callback' => 'rest_sanitize_boolean',
			),
		),
		'callback' => function( $request ) {
			$enabled = (bool) $request->get_param( 'enabled' );
			update_option( 'stk_e2e_simulate_dc_integration', $enabled ? '1' : '' );
			return array(
				'enabled' => (bool) get_option( 'stk_e2e_simulate_dc_integration' ),
			);
		},
	) );
} );
