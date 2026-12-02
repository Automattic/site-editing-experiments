/**
 * Pages: every page, in the order the menu shows them. Adding a page adds
 * it to the menu once it's published. Blog posts are below.
 *
 * The order is each page's menu order, which a Page List menu (what a
 * block theme starts with) follows.
 */
import {
	Button,
	TextControl,
	DropdownMenu,
	MenuGroup,
	MenuItem,
	Spinner,
} from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { useState } from '@wordpress/element';
import { __, _x } from '@wordpress/i18n';
import { decodeEntities } from '@wordpress/html-entities';
import {
	chevronUp,
	chevronDown,
	moreVertical,
	home,
	close,
} from '@wordpress/icons';

import { fullEditorUrl } from './settings';
import { store as pageOrderStore, movePages } from './page-order';

const PAGE_QUERY = {
	per_page: 100,
	status: [ 'publish', 'draft' ],
	orderby: 'menu_order',
	order: 'asc',
};
const POST_QUERY = {
	per_page: 5,
	status: [ 'publish', 'draft' ],
};

// Lists are loaded in the default context, which is the one core-data
// checks for unsaved changes, so the title may only be rendered.
const titleOf = ( record ) =>
	decodeEntities(
		( typeof record.title === 'string'
			? record.title
			: ( record.title?.raw ?? record.title?.rendered ) ) || ''
	) || __( '(no title)', 'turner' );

export default function PagesPanel( { current, onOpen, onClose } ) {
	const { pages, posts, frontId } = useSelect( ( select ) => {
		const core = select( coreStore );
		const records = core.getEntityRecords( 'postType', 'page', PAGE_QUERY );
		const site = core.getEditedEntityRecord( 'root', 'site' );
		const moved = select( pageOrderStore ).getOrder();
		return {
			pages: records
				? records
						.map( ( record ) => ( {
							...record,
							...core.getEntityRecordEdits(
								'postType',
								'page',
								record.id
							),
							menu_order: moved[ record.id ] ?? record.menu_order,
						} ) )
						.sort(
							( a, b ) =>
								( a.menu_order ?? 0 ) - ( b.menu_order ?? 0 ) ||
								titleOf( a ).localeCompare(
									titleOf( b ),
									document.documentElement.lang || undefined
								)
						)
				: null,
			posts: core.getEntityRecords( 'postType', 'post', POST_QUERY ),
			frontId:
				site?.show_on_front === 'page'
					? Number( site?.page_on_front )
					: 0,
		};
	}, [] );
	const { editEntityRecord, saveEntityRecord } = useDispatch( coreStore );
	const [ newTitle, setNewTitle ] = useState( '' );
	const [ busy, setBusy ] = useState( false );

	// The new order shows in the menu at once and is saved by Publish. See
	// ./page-order.
	const move = ( index, direction ) => {
		const order = [ ...pages ];
		const to = index + direction;
		[ order[ index ], order[ to ] ] = [ order[ to ], order[ index ] ];
		movePages( order );
	};

	const addPage = async ( event ) => {
		event.preventDefault();
		if ( ! newTitle.trim() ) {
			return;
		}
		setBusy( true );
		const page = await saveEntityRecord( 'postType', 'page', {
			title: newTitle.trim(),
			status: 'draft',
			content: '',
			menu_order: pages?.length ?? 0,
		} );
		setBusy( false );
		setNewTitle( '' );
		if ( page?.id ) {
			onOpen( { postType: 'page', id: page.id } );
		}
	};

	const writePost = async () => {
		setBusy( true );
		// WordPress won't save an empty post, so it starts with one empty
		// paragraph, which is also where the writing starts.
		const post = await saveEntityRecord( 'postType', 'post', {
			title: '',
			status: 'draft',
			content: '<!-- wp:paragraph -->\n<p></p>\n<!-- /wp:paragraph -->',
		} );
		setBusy( false );
		if ( post?.id ) {
			onOpen( { postType: 'post', id: post.id } );
		}
	};

	return (
		<aside
			className="turner-panel"
			aria-label={ _x( 'Pages', 'top bar button and panel', 'turner' ) }
		>
			<div className="turner-panel__head">
				<h2>{ _x( 'Pages', 'top bar button and panel', 'turner' ) }</h2>
				<Button
					icon={ close }
					label={ __( 'Close', 'turner' ) }
					onClick={ onClose }
				/>
			</div>
			<p className="turner-panel__help">
				{ __(
					'Your menu shows your published pages in this order. Moves show in the menu straight away, and on your site when you publish.',
					'turner'
				) }
			</p>
			{ ! pages && <Spinner /> }
			{ pages && (
				<ol className="turner-pages">
					{ pages.map( ( page, index ) => {
						const isCurrent =
							current.postType === 'page' &&
							current.id === page.id;
						return (
							<li
								key={ page.id }
								className={ isCurrent ? 'is-current' : '' }
							>
								<button
									type="button"
									className="turner-pages__open"
									onClick={ () =>
										onOpen( {
											postType: 'page',
											id: page.id,
										} )
									}
									aria-current={
										isCurrent ? 'page' : undefined
									}
								>
									<span className="turner-pages__title">
										{ titleOf( page ) }
									</span>
									{ page.id === frontId && (
										<span className="turner-badge">
											{ __( 'Homepage', 'turner' ) }
										</span>
									) }
									{ page.status === 'draft' && (
										<span className="turner-badge is-draft">
											{ __(
												'Draft · not in the menu yet',
												'turner'
											) }
										</span>
									) }
								</button>
								<Button
									size="small"
									icon={ chevronUp }
									label={ __( 'Move up', 'turner' ) }
									disabled={ index === 0 }
									accessibleWhenDisabled
									onClick={ () => move( index, -1 ) }
								/>
								<Button
									size="small"
									icon={ chevronDown }
									label={ __( 'Move down', 'turner' ) }
									disabled={ index === pages.length - 1 }
									accessibleWhenDisabled
									onClick={ () => move( index, 1 ) }
								/>
								<DropdownMenu
									icon={ moreVertical }
									label={ __( 'More', 'turner' ) }
									toggleProps={ { size: 'small' } }
								>
									{ ( { onClose: closeMenu } ) => (
										<MenuGroup>
											{ page.id !== frontId && (
												<MenuItem
													icon={ home }
													onClick={ () => {
														editEntityRecord(
															'root',
															'site',
															undefined,
															{
																show_on_front:
																	'page',
																page_on_front:
																	page.id,
															}
														);
														closeMenu();
													} }
												>
													{ __(
														'Make this the homepage',
														'turner'
													) }
												</MenuItem>
											) }
											<MenuItem
												href={ fullEditorUrl(
													page.id
												) }
											>
												{ __(
													'Open in the full editor',
													'turner'
												) }
											</MenuItem>
										</MenuGroup>
									) }
								</DropdownMenu>
							</li>
						);
					} ) }
				</ol>
			) }
			<form className="turner-panel__add" onSubmit={ addPage }>
				<TextControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					label={ __( 'New page', 'turner' ) }
					placeholder={ __(
						'For example, Menu or Prices',
						'turner'
					) }
					value={ newTitle }
					onChange={ setNewTitle }
				/>
				<Button
					variant="secondary"
					type="submit"
					disabled={ busy || ! newTitle.trim() }
					accessibleWhenDisabled
					__next40pxDefaultSize
				>
					{ __( 'Add page', 'turner' ) }
				</Button>
			</form>

			<h3 className="turner-panel__subhead">
				{ __( 'Blog posts', 'turner' ) }
			</h3>
			<Button
				variant="secondary"
				onClick={ writePost }
				disabled={ busy }
				accessibleWhenDisabled
			>
				{ __( 'Write a post', 'turner' ) }
			</Button>
			{ posts?.length > 0 && (
				<ul className="turner-posts">
					{ posts.map( ( post ) => (
						<li key={ post.id }>
							<button
								type="button"
								className="turner-pages__open"
								onClick={ () =>
									onOpen( { postType: 'post', id: post.id } )
								}
							>
								<span className="turner-pages__title">
									{ titleOf( post ) }
								</span>
								{ post.status === 'draft' && (
									<span className="turner-badge is-draft">
										{ _x(
											'Draft',
											'post status',
											'turner'
										) }
									</span>
								) }
							</button>
						</li>
					) ) }
				</ul>
			) }
		</aside>
	);
}
