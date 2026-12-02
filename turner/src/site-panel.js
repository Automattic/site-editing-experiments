/**
 * Site: the site's name and logo.
 */
import { Button, TextControl } from '@wordpress/components';
import { MediaUpload } from '@wordpress/media-utils';
import { useSelect } from '@wordpress/data';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { __, _x } from '@wordpress/i18n';
import { close } from '@wordpress/icons';

export default function SitePanel( { onClose } ) {
	const [ title, setTitle ] = useEntityProp( 'root', 'site', 'title' );
	const [ logoId, setLogoId ] = useEntityProp( 'root', 'site', 'site_logo' );
	const logo = useSelect(
		( select ) =>
			logoId ? select( coreStore ).getMedia( logoId ) : null,
		[ logoId ]
	);

	return (
		<aside
			className="turner-panel"
			aria-label={ _x(
				'Site',
				'top bar button and panel: site name and logo',
				'turner'
			) }
		>
			<div className="turner-panel__head">
				<h2>
					{ _x(
						'Site',
						'top bar button and panel: site name and logo',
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
					'Your site’s name and logo show on every page.',
					'turner'
				) }
			</p>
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
						{ _x( 'Remove', 'remove the site logo', 'turner' ) }
					</Button>
				) : null }
			</div>
		</aside>
	);
}
