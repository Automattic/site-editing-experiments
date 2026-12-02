/**
 * What a section can do, shown when the pointer is over it: Layout, Colour,
 * Move up, Move down, Remove. A + above and below adds a section there.
 * The header and footer say they're on every page.
 */
import { Button } from '@wordpress/components';
import { useSelect, useRegistry } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import {
	useState,
	useEffect,
	useRef,
	useReducer,
	useCallback,
} from '@wordpress/element';
import { __, sprintf, _x } from '@wordpress/i18n';
import {
	chevronUp,
	chevronDown,
	trash,
	plus,
	layout as layoutIcon,
	color as colorIcon,
} from '@wordpress/icons';

import AddSection from './add-section';
import LayoutPanel, { hasLayouts } from './layout-panel';
import {
	nextColour,
	moveSection,
	removeSection,
	insertSection,
} from './section-actions';

const LEAVE_DELAY = 250;

const isRTL = () => document.documentElement.dir === 'rtl';

export default function SectionTools( { body } ) {
	const registry = useRegistry();
	const doc = body.ownerDocument;
	const win = doc.defaultView;
	const frame = win?.frameElement;
	const overlayRef = useRef();
	const [ hover, setHover ] = useState( null );
	const [ adding, setAdding ] = useState( null );
	// The section whose layouts are open, by position on the page: picking
	// a layout puts a new block in its place.
	const [ layoutFor, setLayoutFor ] = useState( null );
	// Whether each section has other layouts, worked out once per version
	// of it rather than on every pointer move.
	const layoutCache = useRef( new WeakMap() );
	const [ feedback, setFeedback ] = useState( null );
	const [ , rerender ] = useReducer( ( n ) => n + 1, 0 );
	const leaveTimer = useRef();
	const overTools = useRef( false );

	const { postContentId, sectionIds, partIds } = useSelect( ( select ) => {
		const be = select( blockEditorStore );
		const postContent = be.getBlocksByName
			? be.getBlocksByName( 'core/post-content' )
			: be.__experimentalGetGlobalBlocksByName( 'core/post-content' );
		const parts = be.getBlocksByName
			? be.getBlocksByName( 'core/template-part' )
			: be.__experimentalGetGlobalBlocksByName( 'core/template-part' );
		const id = postContent?.[ 0 ];
		return {
			postContentId: id,
			sectionIds: id ? be.getBlockOrder( id ) : [],
			partIds: parts || [],
		};
	}, [] );

	const elementFor = useCallback(
		( clientId ) => doc.getElementById( `block-${ clientId }` ),
		[ doc ]
	);

	// Which section or shared part is under the pointer.
	useEffect( () => {
		const onMove = ( event ) => {
			clearTimeout( leaveTimer.current );
			const { clientX: x, clientY: y } = event;
			const inside = ( el ) => {
				if ( ! el ) {
					return false;
				}
				const r = el.getBoundingClientRect();
				return (
					y >= r.top && y <= r.bottom && x >= r.left && x <= r.right
				);
			};
			const part = partIds.find( ( id ) => inside( elementFor( id ) ) );
			if ( part ) {
				setHover( { type: 'part', clientId: part } );
				return;
			}
			const section = sectionIds.find( ( id ) =>
				inside( elementFor( id ) )
			);
			if ( section ) {
				setHover( ( current ) =>
					current?.clientId === section
						? current
						: { type: 'section', clientId: section }
				);
				return;
			}
			setHover( null );
		};
		const onLeave = () => {
			clearTimeout( leaveTimer.current );
			leaveTimer.current = setTimeout( () => {
				if ( ! overTools.current ) {
					setHover( null );
				}
			}, LEAVE_DELAY );
		};
		doc.addEventListener( 'mousemove', onMove );
		doc.documentElement.addEventListener( 'mouseleave', onLeave );
		win.addEventListener( 'scroll', rerender );
		win.addEventListener( 'resize', rerender );
		return () => {
			doc.removeEventListener( 'mousemove', onMove );
			doc.documentElement.removeEventListener( 'mouseleave', onLeave );
			win.removeEventListener( 'scroll', rerender );
			win.removeEventListener( 'resize', rerender );
		};
	}, [ doc, win, sectionIds, partIds, elementFor ] );

	// Content can grow while typing or loading pictures.
	useEffect( () => {
		const observer = new win.ResizeObserver( rerender );
		observer.observe( body );
		return () => observer.disconnect();
	}, [ body, win ] );

	useEffect( () => setFeedback( null ), [ hover?.clientId ] );

	const closeLayouts = useCallback( () => setLayoutFor( null ), [] );
	// Sections added, removed or moved under it: the layouts no longer
	// belong to the section at that place.
	const sectionCount = sectionIds.length;
	useEffect( () => {
		setLayoutFor( null );
	}, [ sectionCount ] );

	if ( ! frame || ! postContentId ) {
		return null;
	}

	// Rects inside the iframe, moved into the overlay's coordinates.
	const frameRect = frame.getBoundingClientRect();
	const overlayRect =
		overlayRef.current?.getBoundingClientRect() || frameRect;
	const toOverlay = ( r ) => ( {
		top: r.top + frameRect.top - overlayRect.top,
		left: r.left + frameRect.left - overlayRect.left,
		width: r.width,
		height: r.height,
	} );
	const visibleTop = 0;
	const visibleBottom = frameRect.height;

	const toolsProps = {
		onMouseEnter: () => {
			overTools.current = true;
			clearTimeout( leaveTimer.current );
		},
		onMouseLeave: () => {
			overTools.current = false;
		},
	};

	const children = [];

	// An empty page: one way to start.
	if ( sectionIds.length === 0 ) {
		const el = elementFor( postContentId );
		if ( el ) {
			const r = toOverlay( el.getBoundingClientRect() );
			children.push(
				<div
					key="empty"
					className="turner-empty-page"
					style={ {
						top: r.top,
						left: r.left,
						width: r.width,
						minHeight: Math.max( r.height, 160 ),
					} }
				>
					<Button
						variant="primary"
						icon={ plus }
						onClick={ () => setAdding( { index: 0 } ) }
					>
						{ __( 'Add a section', 'turner' ) }
					</Button>
				</div>
			);
		}
	}

	if ( hover?.type === 'part' ) {
		const el = elementFor( hover.clientId );
		if ( el ) {
			const r = toOverlay( el.getBoundingClientRect() );
			const slug = registry
				.select( blockEditorStore )
				.getBlockAttributes( hover.clientId )?.slug;
			const PART_NAMES = {
				header: __( 'Site header', 'turner' ),
				footer: __( 'Site footer', 'turner' ),
			};
			const name = PART_NAMES[ slug ] || __( 'Shared part', 'turner' );
			children.push(
				<div
					key="part"
					className="turner-part-outline"
					style={ r }
					aria-hidden
				>
					<span className="turner-part-label">
						{ sprintf(
							/* translators: %s: Site header or Site footer. */
							__( '%s · Changes show on every page', 'turner' ),
							name
						) }
					</span>
				</div>
			);
		}
	}

	// While a section's layouts are open, only that section is marked.
	if ( layoutFor !== null ) {
		const el = elementFor( sectionIds[ layoutFor ] );
		if ( el ) {
			children.push(
				<div
					key="layout-outline"
					className="turner-section-outline is-active"
					style={ toOverlay( el.getBoundingClientRect() ) }
					aria-hidden
				/>
			);
		}
	}

	if ( hover?.type === 'section' && layoutFor === null ) {
		const el = elementFor( hover.clientId );
		const index = sectionIds.indexOf( hover.clientId );
		if ( el && index !== -1 ) {
			const r = toOverlay( el.getBoundingClientRect() );
			const toolbarTop = Math.min(
				Math.max( r.top + 12, visibleTop + 12 ),
				r.top + r.height - 52
			);
			const block = registry
				.select( blockEditorStore )
				.getBlock( hover.clientId );
			let layout = block && layoutCache.current.get( block );
			if ( block && layout === undefined ) {
				layout = hasLayouts( registry, hover.clientId );
				layoutCache.current.set( block, layout );
			}
			const run = ( fn ) => {
				const result = fn();
				setFeedback( result?.label || null );
			};

			children.push(
				<div
					key="outline"
					className="turner-section-outline"
					style={ r }
					aria-hidden
				/>
			);
			children.push(
				<div
					key="tools"
					className="turner-section-tools"
					style={
						// At the section's end edge: the right in left-to-right
						// languages, the left in right-to-left ones. Set here,
						// not in CSS, as the RTL stylesheet can't mirror
						// positions measured on screen.
						isRTL()
							? { top: toolbarTop, left: r.left + 12 }
							: {
									top: toolbarTop,
									left: r.left + r.width - 12,
									transform: 'translateX(-100%)',
								}
					}
					{ ...toolsProps }
				>
					<div
						className="turner-section-tools__bar"
						role="toolbar"
						aria-label={ _x(
							'Section',
							'toolbar label',
							'turner'
						) }
					>
						{ layout && (
							<Button
								icon={ layoutIcon }
								onClick={ () => {
									setLayoutFor( index );
									setHover( null );
								} }
								aria-expanded={ false }
							>
								{ _x(
									'Layout',
									'section toolbar button',
									'turner'
								) }
							</Button>
						) }
						<Button
							icon={ colorIcon }
							onClick={ () =>
								run( () =>
									nextColour( registry, hover.clientId, body )
								)
							}
						>
							{ _x(
								'Color',
								'section toolbar button',
								'turner'
							) }
						</Button>
						<Button
							icon={ chevronUp }
							label={ __( 'Move up', 'turner' ) }
							disabled={ index === 0 }
							accessibleWhenDisabled
							onClick={ () => {
								moveSection(
									registry,
									postContentId,
									hover.clientId,
									-1
								);
								rerender();
							} }
						/>
						<Button
							icon={ chevronDown }
							label={ __( 'Move down', 'turner' ) }
							disabled={ index === sectionIds.length - 1 }
							accessibleWhenDisabled
							onClick={ () => {
								moveSection(
									registry,
									postContentId,
									hover.clientId,
									1
								);
								rerender();
							} }
						/>
						<Button
							icon={ trash }
							label={ __( 'Remove section', 'turner' ) }
							isDestructive
							onClick={ () => {
								removeSection(
									registry,
									postContentId,
									hover.clientId
								);
								setHover( null );
							} }
						/>
					</div>
					{ feedback && (
						<div
							className="turner-section-tools__feedback"
							role="status"
						>
							{ feedback }
						</div>
					) }
				</div>
			);

			// + above and below.
			[
				{ at: r.top, index },
				{ at: r.top + r.height, index: index + 1 },
			].forEach( ( { at, index: insertAt } ) => {
				if ( at < visibleTop - 20 || at > visibleBottom + 20 ) {
					return;
				}
				children.push(
					<div
						key={ `add-${ insertAt }` }
						className="turner-add-between"
						style={ {
							top: at,
							left: r.left + r.width / 2,
							transform: 'translate(-50%, -50%)',
						} }
						{ ...toolsProps }
					>
						<Button
							icon={ plus }
							variant="primary"
							onClick={ () => setAdding( { index: insertAt } ) }
						>
							{ __( 'Add section', 'turner' ) }
						</Button>
					</div>
				);
			} );
		}
	}

	return (
		<>
			<div ref={ overlayRef } className="turner-overlay">
				{ children }
			</div>
			{ layoutFor !== null && (
				<LayoutPanel
					registry={ registry }
					postContentId={ postContentId }
					index={ layoutFor }
					onClose={ closeLayouts }
					onChange={ rerender }
				/>
			) }
			{ adding && (
				<AddSection
					onClose={ () => setAdding( null ) }
					onInsert={ ( blocks ) => {
						insertSection(
							registry,
							postContentId,
							blocks,
							adding.index
						);
						setAdding( null );
						setHover( null );
						// Show where it went.
						const id = blocks[ 0 ]?.clientId;
						setTimeout( () => {
							elementFor( id )?.scrollIntoView( {
								behavior: 'smooth',
								block: 'center',
							} );
						}, 100 );
					} }
				/>
			) }
		</>
	);
}
