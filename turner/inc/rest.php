<?php
/**
 * Style previews: the global stylesheet and font faces the site would have
 * with a given look, so the canvas can show it before it's published.
 *
 * Nothing is saved here. Publishing writes the look into the site's own
 * global styles through core's REST API.
 *
 * @package Turner
 */

defined( 'ABSPATH' ) || exit;

/**
 * Registers POST /turner/v1/preview-styles.
 */
function turner_register_rest() {
	register_rest_route(
		'turner/v1',
		'/preview-styles',
		array(
			'methods'             => 'POST',
			'permission_callback' => function () {
				return current_user_can( 'edit_theme_options' );
			},
			'args'                => array(
				'settings' => array(
					'type'    => 'object',
					'default' => array(),
				),
				'styles'   => array(
					'type'    => 'object',
					'default' => array(),
				),
			),
			'callback'            => 'turner_rest_preview_styles',
		)
	);
}
add_action( 'rest_api_init', 'turner_register_rest' );

/**
 * Builds the preview.
 *
 * @param WP_REST_Request $request The request.
 * @return array{css: string, fontFaces: string}
 */
function turner_rest_preview_styles( WP_REST_Request $request ) {
	$data = array(
		'version'  => WP_Theme_JSON::LATEST_SCHEMA,
		'settings' => (array) $request->get_param( 'settings' ),
		'styles'   => (array) $request->get_param( 'styles' ),
	);

	$filter = function () use ( $data ) {
		return new WP_Theme_JSON_Data( $data, 'custom' );
	};
	add_filter( 'wp_theme_json_data_user', $filter, PHP_INT_MAX );
	turner_clean_theme_json_caches();

	$css = wp_get_global_stylesheet();

	ob_start();
	wp_print_font_faces();
	$font_faces = (string) ob_get_clean();
	$font_faces = trim( preg_replace( '#</?style[^>]*>#i', '', $font_faces ) );

	remove_filter( 'wp_theme_json_data_user', $filter, PHP_INT_MAX );
	turner_clean_theme_json_caches();

	return array(
		'css'       => $css,
		'fontFaces' => $font_faces,
	);
}

/**
 * Clears the theme.json caches, so a filter on the user's data is used.
 */
function turner_clean_theme_json_caches() {
	if ( class_exists( 'WP_Theme_JSON_Resolver' ) ) {
		WP_Theme_JSON_Resolver::clean_cached_data();
	}
	if ( function_exists( 'wp_clean_theme_json_cache' ) ) {
		wp_clean_theme_json_cache();
	}
}
