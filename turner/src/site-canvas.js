/**
 * The site, as visitors see it, and editable in place.
 *
 * The page is shown inside its own template, so the header and footer are
 * there. The template itself can't be changed. Inside the page's content and
 * the header and footer, only text, pictures and buttons can be clicked into
 * (each block that holds content); everything else is locked, and sections
 * are changed with the section tools instead.
 */
import {
	BlockEditorProvider,
	BlockCanvas,
	BlockContextProvider,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { parse, getBlockType } from '@wordpress/blocks';
import { useSelect, useRegistry } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { useMemo, useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { useEditorSettings } from './settings';
import SectionTools from './section-tools';
import { useUndoShortcuts } from './undo';
import Loading from './loading';
import { useCanvasBody } from './canvas-body';

const NOOP = () => {};

/**
 * Blocks someone can click into to change what they say or show.
 */
const ALWAYS_CONTENT = [
	'core/site-title',
	'core/site-tagline',
	'core/post-title',
	'core/site-logo',
];

/**
 * Blocks never opened here, with everything inside them. The menu is
 * changed from Pages.
 */
const NEVER = [ 'core/navigation', 'core/query', 'core/comments' ];

function isContentBlock( name ) {
	if ( ALWAYS_CONTENT.includes( name ) ) {
		return true;
	}
	const type = getBlockType( name );
	if ( ! type ) {
		return false;
	}
	if ( type.supports?.contentRole ) {
		return true;
	}
	return Object.values( type.attributes || {} ).some(
		( attribute ) =>
			attribute?.role === 'content' ||
			attribute?.__experimentalRole === 'content'
	);
}

/**
 * The template the page is shown in, following WordPress's template
 * hierarchy for pages.
 *
 * @param {number} pageId Page ID.
 * @return {Object|null|undefined} Template record, null if none, undefined while loading.
 */
function usePageTemplate( pageId ) {
	return useSelect(
		( select ) => {
			const core = select( coreStore );
			const page = core.getEditedEntityRecord(
				'postType',
				'page',
				pageId
			);
			const site = core.getEntityRecord( 'root', 'site' );
			const templates = core.getEntityRecords(
				'postType',
				'wp_template',
				{
					per_page: -1,
				}
			);
			if ( ! page?.id || ! templates || site === undefined ) {
				return undefined;
			}
			const isFront =
				site?.show_on_front === 'page' &&
				Number( site?.page_on_front ) === Number( pageId );
			const slugs = [];
			if ( isFront ) {
				slugs.push( 'front-page' );
			}
			if ( page.template ) {
				slugs.push( page.template );
			}
			if ( page.slug ) {
				slugs.push( `page-${ page.slug }` );
			}
			slugs.push( `page-${ pageId }`, 'page', 'singular', 'index' );
			for ( const slug of slugs ) {
				const found = templates.find( ( t ) => t.slug === slug );
				if ( found ) {
					return found;
				}
			}
			return null;
		},
		[ pageId ]
	);
}

export default function SiteCanvas( { pageId, stylePreview, onOpen } ) {
	const template = usePageTemplate( pageId );
	const settings = useEditorSettings( stylePreview );

	const blocks = useMemo( () => {
		if ( ! template ) {
			return [];
		}
		const raw =
			typeof template.content === 'string'
				? template.content
				: template.content?.raw || '';
		return parse( raw );
		// The template can't be edited here, so parse it once.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ template?.id ] );

	const context = useMemo(
		() => ( { postId: pageId, postType: 'page' } ),
		[ pageId ]
	);

	if ( template === undefined ) {
		return <Loading />;
	}
	if ( template === null ) {
		return (
			<div className="turner-empty">
				{ __( 'This theme has no template for pages.', 'turner' ) }
			</div>
		);
	}

	return (
		<BlockEditorProvider
			value={ blocks }
			onInput={ NOOP }
			onChange={ NOOP }
			settings={ settings }
			useSubRegistry
		>
			<BlockContextProvider value={ context }>
				<Canvas
					styles={ settings.styles }
					pageId={ pageId }
					onOpen={ onOpen }
				/>
			</BlockContextProvider>
		</BlockEditorProvider>
	);
}

function Canvas( { styles, pageId, onOpen } ) {
	const containerRef = useRef();
	const body = useCanvasBody( containerRef );
	useEditingModes();
	useUndoShortcuts( body?.ownerDocument );

	return (
		<div className="turner-canvas" ref={ containerRef }>
			<BlockCanvas height="100%" styles={ styles } />
			{ body && (
				<SectionTools
					body={ body }
					pageId={ pageId }
					onOpen={ onOpen }
				/>
			) }
		</div>
	);
}

/**
 * Sets every block's editing mode: content blocks can be clicked into, the
 * rest is locked. Explicit modes on every block, so it doesn't depend on
 * how a WordPress version derives them.
 */
function useEditingModes() {
	const registry = useRegistry();
	const order = useSelect(
		( select ) => select( blockEditorStore ).getClientIdsWithDescendants(),
		[]
	);

	useEffect( () => {
		const select = registry.select( blockEditorStore );
		const { setBlockEditingMode } = registry.dispatch( blockEditorStore );
		const wanted = new Map();
		wanted.set( '', 'disabled' );

		for ( const clientId of order ) {
			const name = select.getBlockName( clientId );
			const inNever =
				NEVER.includes( name ) ||
				select
					.getBlockParents( clientId )
					.some( ( id ) =>
						NEVER.includes( select.getBlockName( id ) )
					);
			wanted.set(
				clientId,
				! inNever && isContentBlock( name ) ? 'contentOnly' : 'disabled'
			);
		}

		registry.batch( () => {
			for ( const [ clientId, mode ] of wanted ) {
				if ( select.getBlockEditingMode( clientId ) !== mode ) {
					setBlockEditingMode( clientId, mode );
				}
			}
		} );
	}, [ order, registry ] );
}
