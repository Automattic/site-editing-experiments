/**
 * The block editor's settings, from the server, plus what the browser adds:
 * uploads, link suggestions, and the style preview while a look is being
 * tried out.
 */
import { useMemo } from '@wordpress/element';
import { uploadMedia } from '@wordpress/media-utils';
import {
	__experimentalFetchLinkSuggestions as fetchLinkSuggestions,
	__experimentalFetchUrlData as fetchUrlData,
} from '@wordpress/core-data';

export const config = window.turnerSettings || {};
const base = config.editorSettings || {};

function mediaUpload( {
	allowedTypes,
	additionalData = {},
	filesList,
	maxUploadFileSize,
	onError = () => {},
	onFileChange,
} ) {
	uploadMedia( {
		allowedTypes,
		filesList,
		onFileChange,
		additionalData,
		maxUploadFileSize: maxUploadFileSize ?? base.maxUploadFileSize,
		onError: ( { message } ) => onError( message ),
		wpAllowedMimeTypes: base.allowedMimeTypes,
	} );
}

/**
 * The editor styles, with the global styles swapped for a preview's.
 *
 * @param {Object|null} preview { css, fontFaces } or null.
 * @return {Array} Styles for the canvas.
 */
// The editor shows things visitors never see, such as an empty featured
// image's placeholder. Hide them, so the canvas looks like the site.
const MATCH_SITE = {
	css: `.wp-block-post-featured-image:has(.components-placeholder),
	.wp-block-post-featured-image:has(.block-editor-media-placeholder) { display: none !important; }`,
	__unstableType: 'plugin',
};

export function getCanvasStyles( preview ) {
	const styles = [ ...( base.styles || [] ), MATCH_SITE ];
	if ( ! preview ) {
		return styles;
	}
	return [
		...styles.filter( ( style ) => ! style.isGlobalStyles ),
		{
			css: preview.css,
			isGlobalStyles: true,
			__unstableType: 'globalStyles',
		},
		...( preview.fontFaces
			? [ { css: preview.fontFaces, __unstableType: 'theme' } ]
			: [] ),
	];
}

/**
 * @param {Object|null} preview Style preview.
 * @param {Object}      extra   More settings.
 * @return {Object} Block editor settings.
 */
export function useEditorSettings( preview, extra = {} ) {
	return useMemo(
		() => ( {
			...base,
			styles: getCanvasStyles( preview ),
			mediaUpload,
			__experimentalFetchLinkSuggestions: ( search, searchOptions ) =>
				fetchLinkSuggestions( search, searchOptions, base ),
			__experimentalFetchRichUrlData: fetchUrlData,
			hasFixedToolbar: false,
			focusMode: false,
			...extra,
		} ),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ preview, JSON.stringify( extra ) ]
	);
}

export function fullEditorUrl( postId ) {
	return `${ config.adminUrl }post.php?post=${ postId }&action=edit`;
}
