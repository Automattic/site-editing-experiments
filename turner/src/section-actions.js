/**
 * What the section tools do. Every change writes core block attributes or
 * reorders core blocks, so the page keeps working without this plugin.
 *
 * Sections are changed with replaceInnerBlocks and updateBlockAttributes,
 * which don't check editing modes; the page's content is locked to
 * everything else.
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { hasBlockSupport } from '@wordpress/blocks';
import { __, sprintf } from '@wordpress/i18n';

const LAYOUT_BLOCKS = [ 'core/media-text', 'core/columns', 'core/cover' ];

function findLayoutTarget( be, clientId, depth = 0 ) {
	const name = be.getBlockName( clientId );
	if ( LAYOUT_BLOCKS.includes( name ) ) {
		return clientId;
	}
	if ( depth >= 3 ) {
		return null;
	}
	for ( const child of be.getBlockOrder( clientId ) ) {
		const found = findLayoutTarget( be, child, depth + 1 );
		if ( found ) {
			return found;
		}
	}
	return null;
}

const pct = ( value ) =>
	value === undefined || value === '' ? null : parseFloat( value );
const near = ( a, b ) =>
	( a === null && b === null ) ||
	( a !== null && b !== null && Math.abs( a - b ) < 1 );

/**
 * The layouts a section can cycle through, for the first media & text,
 * columns or cover block in it. Each is a set of core attributes.
 * @param be
 * @param targetId
 */
function getLayouts( be, targetId ) {
	const name = be.getBlockName( targetId );
	const attrs = be.getBlockAttributes( targetId );

	if ( name === 'core/media-text' ) {
		const options = [
			{ mediaPosition: 'left', mediaWidth: 50 },
			{ mediaPosition: 'right', mediaWidth: 50 },
			{ mediaPosition: 'left', mediaWidth: 35 },
			{ mediaPosition: 'right', mediaWidth: 35 },
		];
		const current = options.findIndex(
			( o ) =>
				o.mediaPosition === ( attrs.mediaPosition || 'left' ) &&
				near( o.mediaWidth, attrs.mediaWidth ?? 50 )
		);
		return {
			current,
			count: options.length,
			apply: ( registry, i ) =>
				registry
					.dispatch( blockEditorStore )
					.updateBlockAttributes( targetId, options[ i ] ),
		};
	}

	if ( name === 'core/cover' ) {
		const options = [
			'center center',
			'bottom left',
			'top left',
			'center right',
		];
		const current = options.indexOf(
			attrs.contentPosition || 'center center'
		);
		return {
			current,
			count: options.length,
			apply: ( registry, i ) =>
				registry
					.dispatch( blockEditorStore )
					.updateBlockAttributes( targetId, {
						contentPosition: options[ i ],
					} ),
		};
	}

	if ( name === 'core/columns' ) {
		const columns = be.getBlockOrder( targetId );
		const n = columns.length;
		if ( n < 2 ) {
			return null;
		}
		const even = Array( n ).fill( null );
		let options;
		if ( n === 2 ) {
			options = [ even, [ 66.66, 33.33 ], [ 33.33, 66.66 ] ];
		} else {
			const rest = ( 50 / ( n - 1 ) ).toFixed( 2 ) * 1;
			options = [
				even,
				[ 50, ...Array( n - 1 ).fill( rest ) ],
				[ ...Array( n - 1 ).fill( rest ), 50 ],
			];
		}
		const widths = columns.map( ( id ) =>
			pct( be.getBlockAttributes( id ).width )
		);
		const current = options.findIndex( ( o ) =>
			o.every( ( w, i ) => near( w, widths[ i ] ) )
		);
		return {
			current,
			count: options.length,
			apply: ( registry, i ) => {
				const { updateBlockAttributes } =
					registry.dispatch( blockEditorStore );
				registry.batch( () => {
					columns.forEach( ( id, c ) => {
						const w = options[ i ][ c ];
						updateBlockAttributes( id, {
							width: w === null ? undefined : `${ w }%`,
						} );
					} );
				} );
			},
		};
	}
	return null;
}

/**
 * Moves the section to its next layout.
 *
 * @param {Object} registry       Data registry.
 * @param {string} clientId       Section.
 * @param {Object} options        { dryRun } only says whether there are layouts.
 * @param          options.dryRun
 * @return {Object|null} { label } or null if it has one layout.
 */
export function nextLayout( registry, clientId, { dryRun = false } = {} ) {
	const be = registry.select( blockEditorStore );
	const target = findLayoutTarget( be, clientId );
	const layouts = target && getLayouts( be, target );
	if ( ! layouts ) {
		return null;
	}
	if ( dryRun ) {
		return { label: '' };
	}
	const next = ( layouts.current + 1 ) % layouts.count;
	layouts.apply( registry, next );
	return {
		label: sprintf(
			/* translators: 1: layout number, 2: how many layouts. */
			__( 'Layout %1$d of %2$d', 'turner' ),
			next + 1,
			layouts.count
		),
	};
}

function luminance( hex ) {
	const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec( ( hex || '' ).trim() );
	if ( ! m ) {
		return null;
	}
	let h = m[ 1 ];
	if ( h.length === 3 ) {
		h = h
			.split( '' )
			.map( ( c ) => c + c )
			.join( '' );
	}
	const [ r, g, b ] = [ 0, 2, 4 ].map( ( i ) => {
		const v = parseInt( h.slice( i, i + 2 ), 16 ) / 255;
		return v <= 0.03928
			? v / 12.92
			: Math.pow( ( v + 0.055 ) / 1.055, 2.4 );
	} );
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbToHex( rgb ) {
	const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec( rgb || '' );
	if ( ! m ) {
		return null;
	}
	return (
		'#' +
		m
			.slice( 1, 4 )
			.map( ( n ) => Number( n ).toString( 16 ).padStart( 2, '0' ) )
			.join( '' )
	);
}

function contrast( a, b ) {
	const [ hi, lo ] = [ a, b ].sort( ( x, y ) => y - x );
	return ( hi + 0.05 ) / ( lo + 0.05 );
}

/**
 * The theme's colours, as the canvas shows them now (so a look being tried
 * out counts).
 * @param be
 * @param body
 */
function getPalette( be, body ) {
	const features =
		be.getSettings().__experimentalFeatures?.color?.palette || {};
	const palette = features.theme || features.default || [];
	const style = body.ownerDocument.defaultView.getComputedStyle( body );
	return palette.map( ( c ) => {
		const live = style
			.getPropertyValue( `--wp--preset--color--${ c.slug }` )
			.trim();
		return { ...c, value: live || c.color };
	} );
}

/**
 * Moves the section to its next background colour from the theme's
 * palette, with whichever theme colour reads best on it for text, and then
 * back to the theme's own.
 * @param registry
 * @param clientId
 * @param body
 */
export function nextColour( registry, clientId, body ) {
	const be = registry.select( blockEditorStore );
	const name = be.getBlockName( clientId );
	const attrs = be.getBlockAttributes( clientId );
	// Skip colours that look like the page behind the section: a click
	// should always show a change.
	const pageBg = rgbToHex(
		body.ownerDocument.defaultView.getComputedStyle( body ).backgroundColor
	);
	const pageLum = luminance( pageBg );
	const palette = getPalette( be, body ).filter( ( c ) => {
		const l = luminance( c.value );
		return (
			l !== null && ( pageLum === null || Math.abs( l - pageLum ) > 0.02 )
		);
	} );
	if ( ! palette.length ) {
		return {
			label: __( 'This theme has no colours to choose from', 'turner' ),
		};
	}
	const { updateBlockAttributes } = registry.dispatch( blockEditorStore );

	if ( name === 'core/cover' ) {
		const i = palette.findIndex( ( c ) => c.slug === attrs.overlayColor );
		const next = i + 1 < palette.length ? palette[ i + 1 ] : null;
		updateBlockAttributes( clientId, {
			overlayColor: next?.slug,
			customOverlayColor: undefined,
			dimRatio: next
				? Math.max( attrs.dimRatio ?? 50, 50 )
				: attrs.dimRatio,
		} );
		return { label: next ? next.name : __( 'Theme colour', 'turner' ) };
	}

	if ( ! hasBlockSupport( name, 'color' ) ) {
		return { label: __( 'This section can’t change colour', 'turner' ) };
	}

	const i = palette.findIndex( ( c ) => c.slug === attrs.backgroundColor );
	const next = i + 1 < palette.length ? palette[ i + 1 ] : null;
	// Text in the theme's base or contrast colour: in block themes they're
	// the light and dark pair in every look, so the text stays readable
	// when the look changes. Other colours only if a theme has neither.
	let text;
	if ( next ) {
		const bg = luminance( next.value );
		const pair = palette.filter( ( c ) =>
			[ 'base', 'contrast' ].includes( c.slug )
		);
		const candidates = ( pair.length === 2 ? pair : palette ).filter(
			( c ) => c.slug !== next.slug
		);
		if ( next.slug === 'base' && pair.length === 2 ) {
			text = pair.find( ( c ) => c.slug === 'contrast' );
		} else if ( next.slug === 'contrast' && pair.length === 2 ) {
			text = pair.find( ( c ) => c.slug === 'base' );
		} else {
			text = candidates.reduce(
				( best, c ) =>
					! best ||
					contrast( bg, luminance( c.value ) ) >
						contrast( bg, luminance( best.value ) )
						? c
						: best,
				null
			);
		}
	}
	const style = attrs.style || {};
	updateBlockAttributes( clientId, {
		backgroundColor: next?.slug,
		textColor: next ? text?.slug : undefined,
		gradient: undefined,
		style: {
			...style,
			color: {
				...( style.color || {} ),
				background: undefined,
				text: undefined,
				gradient: undefined,
			},
		},
	} );
	return { label: next ? next.name : __( 'Theme colour', 'turner' ) };
}

function setSections( registry, postContentId, blocks ) {
	registry
		.dispatch( blockEditorStore )
		.replaceInnerBlocks( postContentId, blocks, false );
}

export function moveSection( registry, postContentId, clientId, direction ) {
	const be = registry.select( blockEditorStore );
	const blocks = [ ...be.getBlocks( postContentId ) ];
	const from = blocks.findIndex( ( b ) => b.clientId === clientId );
	const to = from + direction;
	if ( from === -1 || to < 0 || to >= blocks.length ) {
		return;
	}
	[ blocks[ from ], blocks[ to ] ] = [ blocks[ to ], blocks[ from ] ];
	setSections( registry, postContentId, blocks );
}

export function removeSection( registry, postContentId, clientId ) {
	const be = registry.select( blockEditorStore );
	setSections(
		registry,
		postContentId,
		be.getBlocks( postContentId ).filter( ( b ) => b.clientId !== clientId )
	);
}

export function insertSection( registry, postContentId, newBlocks, index ) {
	const be = registry.select( blockEditorStore );
	const blocks = [ ...be.getBlocks( postContentId ) ];
	blocks.splice( index, 0, ...newBlocks );
	setSections( registry, postContentId, blocks );
}
