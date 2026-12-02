/**
 * Blog posts open in a plain writing view: a title, then words and
 * pictures. No template around it, and only the blocks writing needs.
 */
import {
	BlockEditorProvider,
	BlockCanvas,
	BlockList,
} from '@wordpress/block-editor';
import { useEntityBlockEditor, useEntityProp } from '@wordpress/core-data';
import { useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { useEditorSettings } from './settings';
import { useUndoShortcuts } from './undo';
import { useCanvasBody } from './canvas-body';

const WRITING_BLOCKS = [
	'core/paragraph',
	'core/heading',
	'core/image',
	'core/gallery',
	'core/list',
	'core/list-item',
	'core/quote',
	'core/separator',
	'core/embed',
];
// The canvas is an iframe, so these are inline.
const PAGE_STYLE = {
	maxWidth: 'var(--wp--style--global--content-size, 680px)',
	margin: '0 auto',
	padding: '48px 24px 120px',
};
const TITLE_STYLE = {
	display: 'block',
	width: '100%',
	border: 0,
	padding: 0,
	margin: '0 0 24px',
	background: 'transparent',
	color: 'inherit',
	font: 'inherit',
	fontSize: 'var(--wp--preset--font-size--xx-large, 2.5em)',
	lineHeight: 1.2,
	resize: 'none',
	overflow: 'hidden',
	outline: 'none',
};
const EXTRA = { allowedBlockTypes: WRITING_BLOCKS, templateLock: false };

export default function Writer( { postId, stylePreview } ) {
	const [ blocks, onInput, onChange ] = useEntityBlockEditor(
		'postType',
		'post',
		{
			id: postId,
		}
	);
	const settings = useEditorSettings( stylePreview, EXTRA );
	const containerRef = useRef();
	const body = useCanvasBody( containerRef );
	useUndoShortcuts( body?.ownerDocument );

	return (
		<BlockEditorProvider
			value={ blocks }
			onInput={ onInput }
			onChange={ onChange }
			settings={ settings }
		>
			<div className="turner-canvas turner-writer" ref={ containerRef }>
				<BlockCanvas height="100%" styles={ settings.styles }>
					<div className="turner-writer__page" style={ PAGE_STYLE }>
						<PostTitle postId={ postId } />
						<BlockList />
					</div>
				</BlockCanvas>
			</div>
		</BlockEditorProvider>
	);
}

function PostTitle( { postId } ) {
	const [ title, setTitle ] = useEntityProp(
		'postType',
		'post',
		'title',
		postId
	);
	return (
		<textarea
			className="turner-writer__title wp-block-post-title"
			style={ TITLE_STYLE }
			rows={ 1 }
			value={ title || '' }
			placeholder={ __( 'Add a title', 'turner' ) }
			aria-label={ __( 'Title', 'turner' ) }
			onChange={ ( event ) =>
				setTitle( event.target.value.replace( /\n/g, ' ' ) )
			}
			onInput={ ( event ) => {
				event.target.style.height = 'auto';
				event.target.style.height = `${ event.target.scrollHeight }px`;
			} }
		/>
	);
}
