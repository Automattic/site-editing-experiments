/**
 * Style: a handful of complete looks (the theme's style variations that set
 * both colours and fonts), plus the site's name and logo. No separate
 * colour or font pickers.
 */
import { Button, TextControl, Spinner } from '@wordpress/components';
import { MediaUpload } from '@wordpress/media-utils';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { __ } from '@wordpress/i18n';
import { close } from '@wordpress/icons';

const MAX_LOOKS = 6;

const hasColour = ( v ) => !! ( v.settings?.color || v.styles?.color );
const hasType = ( v ) => !! ( v.settings?.typography || v.styles?.typography );

function swatches( variation ) {
	const palette = variation.settings?.color?.palette;
	const list = Array.isArray( palette ) ? palette : palette?.theme || [];
	return list.slice( 0, 5 ).map( ( c ) => c.color );
}

function fontName( variation ) {
	const families = variation.settings?.typography?.fontFamilies;
	const list = Array.isArray( families ) ? families : families?.theme || [];
	return list[ 0 ]?.name || '';
}

const same = ( a, b ) =>
	JSON.stringify( a || {} ) === JSON.stringify( b || {} );

export default function StylePanel( { onClose } ) {
	const { looks, id, edited, base } = useSelect( ( select ) => {
		const core = select( coreStore );
		const variations =
			core.__experimentalGetCurrentThemeGlobalStylesVariations();
		const gsId = core.__experimentalGetCurrentGlobalStylesId();
		return {
			looks: variations
				? variations
						.filter( ( v ) => hasColour( v ) && hasType( v ) )
						.slice( 0, MAX_LOOKS )
				: null,
			id: gsId,
			edited: gsId
				? core.getEditedEntityRecord( 'root', 'globalStyles', gsId )
				: null,
			base: core.__experimentalGetCurrentThemeBaseGlobalStyles(),
		};
	}, [] );
	const { editEntityRecord } = useDispatch( coreStore );
	const [ title, setTitle ] = useEntityProp( 'root', 'site', 'title' );
	const [ logoId, setLogoId ] = useEntityProp( 'root', 'site', 'site_logo' );
	const logo = useSelect(
		( select ) =>
			logoId ? select( coreStore ).getMedia( logoId ) : null,
		[ logoId ]
	);

	const choose = ( variation ) => {
		if ( ! id ) {
			return;
		}
		editEntityRecord( 'root', 'globalStyles', id, {
			settings: variation?.settings || {},
			styles: variation?.styles || {},
		} );
	};

	const isChosen = ( variation ) =>
		edited &&
		same( edited.settings, variation?.settings ) &&
		same( edited.styles, variation?.styles );

	const themeSwatches = swatches( base || {} );

	return (
		<aside className="turner-panel" aria-label={ __( 'Style', 'turner' ) }>
			<div className="turner-panel__head">
				<h2>{ __( 'Style', 'turner' ) }</h2>
				<Button
					icon={ close }
					label={ __( 'Close', 'turner' ) }
					onClick={ onClose }
				/>
			</div>
			<p className="turner-panel__help">
				{ __(
					'A look sets the colours and fonts for your whole site.',
					'turner'
				) }
			</p>
			{ ! looks && <Spinner /> }
			{ looks && (
				<ul className="turner-looks">
					<li>
						<Look
							title={ __( 'Theme default', 'turner' ) }
							colours={ themeSwatches }
							font={ fontName( base || {} ) }
							isChosen={ isChosen( null ) }
							onClick={ () => choose( null ) }
						/>
					</li>
					{ looks.map( ( variation ) => (
						<li key={ variation.title }>
							<Look
								title={ variation.title }
								colours={ swatches( variation ) }
								font={ fontName( variation ) }
								isChosen={ isChosen( variation ) }
								onClick={ () => choose( variation ) }
							/>
						</li>
					) ) }
				</ul>
			) }

			<h3 className="turner-panel__subhead">
				{ __( 'Your site', 'turner' ) }
			</h3>
			<TextControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Site name', 'turner' ) }
				value={ title || '' }
				onChange={ setTitle }
			/>
			<div className="turner-logo">
				<span className="turner-logo__label">
					{ __( 'Logo', 'turner' ) }
				</span>
				{ logo?.source_url && (
					<img
						src={ logo.source_url }
						alt=""
						className="turner-logo__image"
					/>
				) }
				<MediaUpload
					allowedTypes={ [ 'image' ] }
					value={ logoId }
					onSelect={ ( media ) => setLogoId( media.id ) }
					render={ ( { open } ) => (
						<Button variant="secondary" onClick={ open }>
							{ logoId
								? __( 'Change logo', 'turner' )
								: __( 'Add a logo', 'turner' ) }
						</Button>
					) }
				/>
				{ logoId ? (
					<Button
						variant="tertiary"
						isDestructive
						onClick={ () => setLogoId( 0 ) }
					>
						{ __( 'Remove', 'turner' ) }
					</Button>
				) : null }
			</div>
		</aside>
	);
}

function Look( { title, colours, font, isChosen, onClick } ) {
	return (
		<button
			type="button"
			className={ `turner-look${ isChosen ? ' is-chosen' : '' }` }
			onClick={ onClick }
			aria-pressed={ !! isChosen }
		>
			<span className="turner-look__swatches" aria-hidden>
				{ colours.map( ( c, i ) => (
					<span key={ i } style={ { background: c } } />
				) ) }
			</span>
			<span className="turner-look__title">{ title }</span>
			{ font && <span className="turner-look__font">{ font }</span> }
		</button>
	);
}
