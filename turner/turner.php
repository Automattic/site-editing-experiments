<?php
/**
 * Plugin Name:       Turner (experiment)
 * Description:       A very simple site editor. You edit the website itself: click text to type, click a picture to replace it, and hover a section to change its layout or colour, move it or remove it. The top bar has Pages, Style and Publish, and one link to the full editor. Everything it saves is core block markup and core settings.
 * Version:           0.1.0
 * Requires at least: 6.8
 * Requires PHP:      7.4
 * Author:            Automattic
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       turner
 * Domain Path:       /languages
 *
 * @package Turner
 */

defined( 'ABSPATH' ) || exit;

define( 'TURNER_VERSION', '0.1.0' );
define( 'TURNER_DIR', plugin_dir_path( __FILE__ ) );
define( 'TURNER_URL', plugin_dir_url( __FILE__ ) );

require_once TURNER_DIR . 'inc/sample.php';
require_once TURNER_DIR . 'inc/rest.php';

/**
 * Translations: PHP strings from languages/turner-{locale}.mo, or from
 * WordPress's own language folder when a translation is installed there.
 */
function turner_load_textdomain() {
	load_plugin_textdomain( 'turner', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
}
add_action( 'init', 'turner_load_textdomain' );

/**
 * The screen's hook suffix, set when the menu item is added.
 *
 * @var string
 */
$GLOBALS['turner_hook'] = '';

/**
 * Adds "Simple editor" to wp-admin, near the top.
 */
function turner_admin_menu() {
	$GLOBALS['turner_hook'] = add_menu_page(
		__( 'Simple editor', 'turner' ),
		__( 'Simple editor', 'turner' ),
		'edit_theme_options',
		'turner',
		'turner_render_screen',
		'dashicons-edit-page',
		2
	);
	add_action( 'load-' . $GLOBALS['turner_hook'], 'turner_load_screen' );
}
add_action( 'admin_menu', 'turner_admin_menu' );

/**
 * The page the editor opens on: the one asked for, else the home page,
 * else the first page.
 *
 * @return int
 */
function turner_initial_page_id() {
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( isset( $_GET['postId'] ) ) {
		return absint( $_GET['postId'] ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}
	if ( 'page' === get_option( 'show_on_front' ) && get_option( 'page_on_front' ) ) {
		return (int) get_option( 'page_on_front' );
	}
	$pages = get_posts(
		array(
			'post_type'   => 'page',
			'post_status' => 'publish',
			'numberposts' => 1,
			'orderby'     => 'menu_order',
			'order'       => 'ASC',
			'fields'      => 'ids',
		)
	);
	return $pages ? (int) $pages[0] : 0;
}

/**
 * Loads everything the editor needs, before the admin page is printed.
 */
function turner_load_screen() {
	if ( ! wp_is_block_theme() ) {
		wp_die( esc_html__( 'The simple editor needs a block theme, such as Twenty Twenty-Five.', 'turner' ) );
	}

	// No admin notices over the editor.
	remove_all_actions( 'admin_notices' );
	remove_all_actions( 'all_admin_notices' );

	add_filter(
		'admin_body_class',
		function ( $classes ) {
			return $classes . ' turner-screen';
		}
	);

	add_action( 'admin_enqueue_scripts', 'turner_enqueue' );
}

/**
 * Enqueues the editor app, with the block editor's settings and preloaded
 * data.
 */
function turner_enqueue() {
	$asset = include TURNER_DIR . 'build/index.asset.php';

	$context  = new WP_Block_Editor_Context( array( 'name' => 'turner/editor' ) );
	$settings = get_block_editor_settings(
		array(
			'__experimentalBlockPatterns'          => array(),
			'__experimentalBlockPatternCategories' => array(),
		),
		$context
	);

	$page_id = turner_initial_page_id();

	// Preload what the first screen asks for, as the site editor does.
	$stylesheet = get_stylesheet();
	block_editor_rest_api_preload(
		array(
			'/wp/v2/types?context=view',
			'/wp/v2/types/wp_template?context=edit',
			'/wp/v2/types/wp_template_part?context=edit',
			'/wp/v2/templates?context=edit&per_page=-1',
			'/wp/v2/settings',
			'/wp/v2/themes?context=edit&status=active',
			'/wp/v2/global-styles/themes/' . $stylesheet . '?context=view',
			'/wp/v2/global-styles/themes/' . $stylesheet . '/variations?context=view',
			array( '/wp/v2/settings', 'OPTIONS' ),
			$page_id ? '/wp/v2/pages/' . $page_id . '?context=edit' : '/wp/v2/pages?context=edit',
		),
		$context
	);

	// The block types WordPress knows about on the server, and their
	// categories, as the post and site editors bootstrap them.
	wp_add_inline_script(
		'wp-blocks',
		sprintf( 'wp.blocks.setCategories( %s );', wp_json_encode( get_block_categories( $context ) ) ),
		'after'
	);
	wp_add_inline_script(
		'wp-blocks',
		'wp.blocks.unstable__bootstrapServerSideBlockDefinitions(' . wp_json_encode( get_block_editor_server_block_settings() ) . ');'
	);

	wp_enqueue_script( 'turner', TURNER_URL . 'build/index.js', $asset['dependencies'], $asset['version'], true );
	// The app's strings: languages/turner-{locale}-turner.json, or
	// WordPress's own language folder.
	wp_set_script_translations( 'turner', 'turner', TURNER_DIR . 'languages' );
	wp_add_inline_script(
		'turner',
		'window.turnerSettings = ' . wp_json_encode(
			array(
				'editorSettings' => $settings,
				'pageId'         => $page_id,
				'adminUrl'       => admin_url(),
				'siteUrl'        => home_url( '/' ),
				'stylesheet'     => $stylesheet,
			)
		) . ';',
		'before'
	);

	wp_enqueue_style( 'turner', TURNER_URL . 'build/style-index.css', array( 'wp-components', 'wp-block-editor', 'wp-edit-blocks', 'wp-format-library' ), $asset['version'] );
	// Right-to-left languages get the mirrored stylesheet.
	wp_style_add_data( 'turner', 'rtl', 'replace' );

	wp_enqueue_media();
	wp_enqueue_editor_format_library_assets();

	// Lets other blocks and plugins add their editor scripts, as in the
	// other editors.
	do_action( 'enqueue_block_editor_assets' );
}

/**
 * The admin page itself: the app mounts here.
 */
function turner_render_screen() {
	echo '<div id="turner-root" class="turner-root"></div>';
}

/**
 * A "Simple editor" link in the admin bar on the front end, for the page
 * being looked at.
 *
 * @param WP_Admin_Bar $bar The admin bar.
 */
function turner_admin_bar( $bar ) {
	if ( is_admin() || ! current_user_can( 'edit_theme_options' ) || ! wp_is_block_theme() ) {
		return;
	}
	$args = array( 'page' => 'turner' );
	if ( is_page() ) {
		$args['postId'] = get_queried_object_id();
	}
	$bar->add_node(
		array(
			'id'    => 'turner',
			'title' => __( 'Simple editor', 'turner' ),
			'href'  => add_query_arg( $args, admin_url( 'admin.php' ) ),
		)
	);
}
add_action( 'admin_bar_menu', 'turner_admin_bar', 81 );
