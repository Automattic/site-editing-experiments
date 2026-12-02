/**
 * The app: a top bar with Pages, Style and Publish over the site itself.
 */
import { SlotFillProvider, Popover, Button } from '@wordpress/components';
import { useState, useEffect, useRef } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { __, _x, isRTL } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { undo as undoIcon, redo as redoIcon } from '@wordpress/icons';

import { config, fullEditorUrl } from './settings';
import SiteCanvas from './site-canvas';
import Writer from './writer';
import PagesPanel from './pages-panel';
import StylePanel from './style-panel';
import SitePanel from './site-panel';
import PublishButton from './publish-button';
import { useUndoShortcuts } from './undo';
import { store as pageOrderStore } from './page-order';

export default function App() {
	const [ doc, setDoc ] = useState( {
		postType: 'page',
		id: config.pageId,
	} );
	const [ panel, setPanel ] = useState( null );
	const stylePreview = useStylePreview();
	const { undo, redo } = useDispatch( coreStore );
	const { hasUndo, hasRedo, title } = useSelect(
		( select ) => {
			const core = select( coreStore );
			const record = doc.id
				? core.getEditedEntityRecord( 'postType', doc.postType, doc.id )
				: null;
			return {
				hasUndo: core.hasUndo(),
				hasRedo: core.hasRedo(),
				title: record?.title,
			};
		},
		[ doc ]
	);
	useUndoShortcuts( document );
	useWarnBeforeLeaving();

	const open = ( next ) => {
		setDoc( next );
		setPanel( null );
	};
	const toggle = ( name ) => setPanel( panel === name ? null : name );

	return (
		<SlotFillProvider>
			<div className="turner">
				<header className="turner-bar">
					<div className="turner-bar__start">
						<Button
							className="turner-bar__pages"
							variant={
								panel === 'pages' ? 'primary' : 'secondary'
							}
							onClick={ () => toggle( 'pages' ) }
							aria-expanded={ panel === 'pages' }
						>
							<span>
								{ _x(
									'Pages',
									'top bar button and panel',
									'turner'
								) }
							</span>
							{ doc.id ? (
								<span className="turner-bar__current">
									{ title || __( '(no title)', 'turner' ) }
								</span>
							) : null }
						</Button>
						<Button
							variant={
								panel === 'site' ? 'primary' : 'secondary'
							}
							onClick={ () => toggle( 'site' ) }
							aria-expanded={ panel === 'site' }
						>
							{ _x(
								'Site',
								'top bar button and panel: site name and logo',
								'turner'
							) }
						</Button>
						<Button
							variant={
								panel === 'style' ? 'primary' : 'secondary'
							}
							onClick={ () => toggle( 'style' ) }
							aria-expanded={ panel === 'style' }
						>
							{ _x(
								'Style',
								'top bar button and panel: colors and fonts',
								'turner'
							) }
						</Button>
					</div>
					<div className="turner-bar__end">
						<Button
							icon={ isRTL() ? redoIcon : undoIcon }
							label={ __( 'Undo', 'turner' ) }
							disabled={ ! hasUndo }
							accessibleWhenDisabled
							onClick={ () => undo() }
						/>
						<Button
							icon={ isRTL() ? undoIcon : redoIcon }
							label={ __( 'Redo', 'turner' ) }
							disabled={ ! hasRedo }
							accessibleWhenDisabled
							onClick={ () => redo() }
						/>
						{ doc.id ? (
							<Button
								variant="tertiary"
								href={ fullEditorUrl( doc.id ) }
								className="turner-bar__full"
							>
								{ __( 'Open the full editor', 'turner' ) }
							</Button>
						) : null }
						<PublishButton doc={ doc } />
					</div>
				</header>
				<div className="turner-body">
					{ renderDoc( doc, stylePreview, open ) }
					{ panel === 'pages' && (
						<PagesPanel
							current={ doc }
							onOpen={ open }
							onClose={ () => setPanel( null ) }
						/>
					) }
					{ panel === 'site' && (
						<SitePanel onClose={ () => setPanel( null ) } />
					) }
					{ panel === 'style' && (
						<StylePanel onClose={ () => setPanel( null ) } />
					) }
				</div>
				<Popover.Slot />
			</div>
		</SlotFillProvider>
	);
}

function renderDoc( doc, stylePreview, open ) {
	if ( ! doc.id ) {
		return (
			<div className="turner-empty">
				<p>{ __( 'Your site has no pages yet.', 'turner' ) }</p>
				<p>{ __( 'Open Pages to add one.', 'turner' ) }</p>
			</div>
		);
	}
	if ( doc.postType === 'post' ) {
		return (
			<Writer
				key={ doc.id }
				postId={ doc.id }
				stylePreview={ stylePreview }
			/>
		);
	}
	return (
		<SiteCanvas
			key={ doc.id }
			pageId={ doc.id }
			stylePreview={ stylePreview }
			onOpen={ open }
		/>
	);
}

/**
 * While the site's global styles have unpublished edits (a new look), the
 * canvas shows them, styled by the server. Undoing back to the saved look
 * goes back to the editor's own styles.
 *
 * @return {Object|null} { css, fontFaces } or null.
 */
function useStylePreview() {
	const { key, edits } = useSelect( ( select ) => {
		const core = select( coreStore );
		const id = core.__experimentalGetCurrentGlobalStylesId();
		if ( ! id ) {
			return { key: '' };
		}
		const has = core.hasEditsForEntityRecord( 'root', 'globalStyles', id );
		if ( ! has ) {
			return { key: '' };
		}
		const record = core.getEditedEntityRecord( 'root', 'globalStyles', id );
		const data = {
			settings: record?.settings || {},
			styles: record?.styles || {},
		};
		return { key: JSON.stringify( data ), edits: data };
	}, [] );
	const [ preview, setPreview ] = useState( null );
	const latest = useRef( '' );

	useEffect( () => {
		latest.current = key;
		if ( ! key ) {
			setPreview( null );
			return;
		}
		apiFetch( {
			path: '/turner/v1/preview-styles',
			method: 'POST',
			data: edits,
		} )
			.then( ( result ) => {
				if ( latest.current === key ) {
					setPreview( result );
				}
			} )
			.catch( () => {} );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ key ] );

	return preview;
}

function useWarnBeforeLeaving() {
	const isDirty = useSelect(
		( select ) =>
			select( coreStore ).__experimentalGetDirtyEntityRecords().length >
				0 || select( pageOrderStore ).getChanges().length > 0,
		[]
	);
	useEffect( () => {
		if ( ! isDirty ) {
			return;
		}
		const warn = ( event ) => {
			event.preventDefault();
			event.returnValue = '';
		};
		window.addEventListener( 'beforeunload', warn );
		return () => window.removeEventListener( 'beforeunload', warn );
	}, [ isDirty ] );
}
