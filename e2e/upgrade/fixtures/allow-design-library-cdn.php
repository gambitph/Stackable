<?php
// Test site only: some test machines resolve external hosts to 198.18.x (a reserved range), which WordPress treats as
// internal, so Design Library image sideloading is refused. Allow the Stackable CDN host so it can be tested.
add_filter( 'http_request_host_is_external', function ( $external, $host ) {
	return $host === 'stackable-files.pages.dev' ? true : $external;
}, 10, 2 );
