/**
 * Turner: a very simple site editor.
 */
import { createRoot } from '@wordpress/element';
import { registerCoreBlocks } from '@wordpress/block-library';
import { getBlockTypes } from '@wordpress/blocks';
import { addFilter } from '@wordpress/hooks';
import { MediaUpload } from '@wordpress/media-utils';
import domReady from '@wordpress/dom-ready';

import App from './app';
import './style.scss';

addFilter( 'editor.MediaUpload', 'turner/media-upload', () => MediaUpload );

domReady( () => {
	// Core's blocks, unless another editor script on the page has already
	// registered them.
	if (
		! getBlockTypes().some( ( type ) => type.name === 'core/paragraph' )
	) {
		registerCoreBlocks();
	}
	const root = document.getElementById( 'turner-root' );
	if ( root ) {
		createRoot( root ).render( <App /> );
	}
} );
