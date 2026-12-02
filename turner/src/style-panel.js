/**
 * Style: colours and typography, chosen separately. Each is a short list of
 * the theme's own choices (its style variations): picking colours keeps the
 * fonts, and picking fonts keeps the colours. No separate pickers.
 */
import { Button, Spinner } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { __, _x } from '@wordpress/i18n';
import { close } from '@wordpress/icons';

const MAX_CHOICES = 8;
const EMPTY = { settings: {}, styles: {} };

const isObject = ( value ) =>
	value && typeof value === 'object' && ! Array.isArray( value );

/**
 * Only the colour, or only the typography, of a theme.json config: the
 * settings and styles for it at the top level, and in each element's and
 * block's styles (states such as :hover included).
 *
 * @param {Object}  config  { settings, styles }.
 * @param {string}  aspect  'color' or 'typography'.
 * @param {boolean} without True for everything except that aspect.
 * @return {Object} { settings, styles }.
 */
function pick( config, aspect, without = false ) {
	const keep = ( key ) => ( key === aspect ) !== without;
	const nested = ( key ) =>
		key === 'elements' || key === 'blocks' || key.startsWith( ':' );

	function filterStyles( styles ) {
		const out = {};
		for ( const [ key, value ] of Object.entries( styles || {} ) ) {
			if (
				key === 'elements' ||
				key === 'blocks' ||
				key === 'variations'
			) {
				const group = {};
				for ( const [ name, inner ] of Object.entries( value || {} ) ) {
					if ( isObject( inner ) ) {
						const filtered = filterStyles( inner );
						if ( Object.keys( filtered ).length ) {
							group[ name ] = filtered;
						}
					}
				}
				if ( Object.keys( group ).length ) {
					out[ key ] = group;
				}
			} else if ( nested( key ) && isObject( value ) ) {
				const filtered = filterStyles( value );
				if ( Object.keys( filtered ).length ) {
					out[ key ] = filtered;
				}
			} else if ( keep( key ) ) {
				out[ key ] = value;
			}
		}
		return out;
	}

	const settings = Object.fromEntries(
		Object.entries( config?.settings || {} ).filter( ( [ key ] ) =>
			keep( key )
		)
	);
	return { settings, styles: filterStyles( config?.styles ) };
}

function merge( a = {}, b = {} ) {
	const out = { ...a };
	for ( const [ key, value ] of Object.entries( b ) ) {
		out[ key ] =
			isObject( value ) && isObject( out[ key ] )
				? merge( out[ key ], value )
				: value;
	}
	return out;
}

const has = ( config, aspect ) => {
	const part = pick( config, aspect );
	return (
		Object.keys( part.settings ).length > 0 ||
		Object.keys( part.styles ).length > 0
	);
};

// Compared without regard to key order, which merging changes.
const sorted = ( value ) => {
	if ( Array.isArray( value ) ) {
		return value.map( sorted );
	}
	if ( isObject( value ) ) {
		return Object.fromEntries(
			Object.keys( value )
				.sort()
				.map( ( key ) => [ key, sorted( value[ key ] ) ] )
		);
	}
	return value;
};
const same = ( a, b ) =>
	JSON.stringify( sorted( a ) ) === JSON.stringify( sorted( b ) );

function swatches( config ) {
	const palette = config?.settings?.color?.palette;
	const list = Array.isArray( palette ) ? palette : palette?.theme || [];
	return list.slice( 0, 5 ).map( ( c ) => c.color );
}

function fontNames( config ) {
	const families = config?.settings?.typography?.fontFamilies;
	const list = Array.isArray( families ) ? families : families?.theme || [];
	return list
		.slice( 0, 2 )
		.map( ( f ) => f.name )
		.filter( Boolean )
		.join( ' · ' );
}

/**
 * The theme's choices for one aspect: variations that change only it, or,
 * if the theme has none, that part of its full variations. Duplicates are
 * dropped.
 *
 * @param {Array}  variations Theme style variations.
 * @param {string} aspect     'color' or 'typography'.
 * @return {Array} Choices: { title, config }.
 */
function choicesFor( variations, aspect ) {
	const other = aspect === 'color' ? 'typography' : 'color';
	let list = variations.filter(
		( v ) => has( v, aspect ) && ! has( v, other )
	);
	if ( ! list.length ) {
		list = variations.filter( ( v ) => has( v, aspect ) );
	}
	const seen = new Set();
	const out = [];
	for ( const v of list ) {
		const config = pick( v, aspect );
		const key = JSON.stringify( sorted( config ) );
		if ( ! seen.has( key ) ) {
			seen.add( key );
			out.push( { title: v.title, config } );
		}
	}
	return out.slice( 0, MAX_CHOICES );
}

export default function StylePanel( { onClose } ) {
	const { variations, id, edited, base } = useSelect( ( select ) => {
		const core = select( coreStore );
		const gsId = core.__experimentalGetCurrentGlobalStylesId();
		return {
			variations:
				core.__experimentalGetCurrentThemeGlobalStylesVariations(),
			id: gsId,
			edited: gsId
				? core.getEditedEntityRecord( 'root', 'globalStyles', gsId )
				: null,
			base: core.__experimentalGetCurrentThemeBaseGlobalStyles(),
		};
	}, [] );
	const { editEntityRecord } = useDispatch( coreStore );

	const current = {
		settings: edited?.settings || {},
		styles: edited?.styles || {},
	};

	// Replace one aspect of the site's styles, keeping the rest.
	const choose = ( aspect, config ) => {
		if ( id ) {
			editEntityRecord(
				'root',
				'globalStyles',
				id,
				merge( pick( current, aspect, true ), config || EMPTY )
			);
		}
	};
	const isChosen = ( aspect, config ) =>
		same( pick( current, aspect ), config || EMPTY );

	const sections = [
		{
			aspect: 'color',
			heading: __( 'Colors', 'turner' ),
			preview: ( config ) => ( { colours: swatches( config ) } ),
		},
		{
			aspect: 'typography',
			heading: __( 'Typography', 'turner' ),
			preview: ( config ) => ( { fonts: fontNames( config ) } ),
		},
	];

	return (
		<aside
			className="turner-panel"
			aria-label={ _x(
				'Style',
				'top bar button and panel: colors and fonts',
				'turner'
			) }
		>
			<div className="turner-panel__head">
				<h2>
					{ _x(
						'Style',
						'top bar button and panel: colors and fonts',
						'turner'
					) }
				</h2>
				<Button
					icon={ close }
					label={ __( 'Close', 'turner' ) }
					onClick={ onClose }
				/>
			</div>
			<p className="turner-panel__help">
				{ __(
					'These change your whole site. Colors and fonts are chosen separately.',
					'turner'
				) }
			</p>
			{ ! variations && <Spinner /> }
			{ variations &&
				sections.map( ( { aspect, heading, preview } ) => (
					<section key={ aspect }>
						<h3 className="turner-panel__subhead">{ heading }</h3>
						<ul className="turner-looks">
							<li>
								<Choice
									title={ _x(
										'Theme default',
										'the theme’s own colors or fonts',
										'turner'
									) }
									{ ...preview( base ) }
									isChosen={ isChosen( aspect, null ) }
									onClick={ () => choose( aspect, null ) }
								/>
							</li>
							{ choicesFor( variations, aspect ).map(
								( { title, config } ) => (
									<li key={ title }>
										<Choice
											title={ title }
											{ ...preview( config ) }
											isChosen={ isChosen(
												aspect,
												config
											) }
											onClick={ () =>
												choose( aspect, config )
											}
										/>
									</li>
								)
							) }
						</ul>
					</section>
				) ) }
		</aside>
	);
}

// A font choice is often named after its fonts; don't say it twice.
const words = ( text ) =>
	text
		.toLowerCase()
		.split( /[^\p{L}\p{N}]+/u )
		.filter( Boolean )
		.sort()
		.join( ' ' );
const sameWords = ( a, b ) => words( a ) === words( b );

function Choice( { title, colours, fonts, isChosen, onClick } ) {
	return (
		<button
			type="button"
			className={ `turner-look${ isChosen ? ' is-chosen' : '' }` }
			onClick={ onClick }
			aria-pressed={ !! isChosen }
		>
			{ colours && (
				<span className="turner-look__swatches" aria-hidden>
					{ colours.map( ( c, i ) => (
						<span key={ i } style={ { background: c } } />
					) ) }
				</span>
			) }
			<span className="turner-look__title">{ title }</span>
			{ fonts && ! sameWords( fonts, title ) && (
				<span className="turner-look__font">{ fonts }</span>
			) }
		</button>
	);
}
