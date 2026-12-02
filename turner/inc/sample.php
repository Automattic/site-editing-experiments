<?php
/**
 * A sample site to try Turner on: a home page made of Twenty Twenty-Five
 * patterns, and two more pages. The Playground blueprint makes it.
 *
 * @package Turner
 */

defined( 'ABSPATH' ) || exit;

/**
 * Block markup from registered patterns, in order. Missing ones are skipped.
 *
 * @param string[] $names Pattern names.
 * @return string
 */
function turner_patterns_markup( $names ) {
	$registry = WP_Block_Patterns_Registry::get_instance();
	$out      = array();
	foreach ( $names as $name ) {
		$pattern = $registry->get_registered( $name );
		if ( $pattern ) {
			$out[] = $pattern['content'];
		}
	}
	return implode( "\n\n", $out );
}

/**
 * Makes the sample pages once, sets the home page, and returns its ID.
 *
 * @return int
 */
function turner_create_sample_site() {
	$existing = get_posts(
		array(
			'post_type'   => 'page',
			'post_status' => 'any',
			'meta_key'    => '_turner_sample', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_query_meta_key
			'numberposts' => 1,
			'fields'      => 'ids',
		)
	);
	if ( $existing ) {
		return (int) $existing[0];
	}

	// The default "Sample Page" would be a fourth page in the menu.
	$sample = get_page_by_path( 'sample-page' );
	if ( $sample ) {
		wp_delete_post( $sample->ID, true );
	}

	$home = wp_insert_post(
		array(
			'post_type'    => 'page',
			'post_status'  => 'publish',
			'post_title'   => 'Home',
			'menu_order'   => 0,
			'post_content' => turner_patterns_markup(
				array(
					'twentytwentyfive/hero-full-width-image',
					'twentytwentyfive/services-3-col',
					'twentytwentyfive/heading-and-paragraph-with-image',
					'twentytwentyfive/cta-centered-heading',
				)
			),
			'meta_input'   => array( '_turner_sample' => 1 ),
		)
	);
	if ( ! $home || is_wp_error( $home ) ) {
		return 0;
	}

	wp_insert_post(
		array(
			'post_type'    => 'page',
			'post_status'  => 'publish',
			'post_title'   => 'About',
			'menu_order'   => 1,
			'post_content' => turner_patterns_markup( array( 'twentytwentyfive/text-faqs', 'twentytwentyfive/testimonials-2-col' ) ),
		)
	);
	wp_insert_post(
		array(
			'post_type'    => 'page',
			'post_status'  => 'publish',
			'post_title'   => 'Contact',
			'menu_order'   => 2,
			'post_content' => turner_patterns_markup( array( 'twentytwentyfive/contact-centered-social-link' ) ),
		)
	);

	update_option( 'show_on_front', 'page' );
	update_option( 'page_on_front', $home );
	return (int) $home;
}
