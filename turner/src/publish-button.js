/**
 * Publish: saves every change at once (the page, the header and footer,
 * the look, the site name, the page order), and publishes a draft that's
 * open. There's no separate Save.
 */
import { Button } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { __, _n, sprintf, _x } from '@wordpress/i18n';

export default function PublishButton( { doc } ) {
	const [ message, setMessage ] = useState( '' );
	const { dirty, isSaving, isDraft } = useSelect(
		( select ) => {
			const core = select( coreStore );
			const record = doc.id
				? core.getEditedEntityRecord( 'postType', doc.postType, doc.id )
				: null;
			return {
				dirty: core.__experimentalGetDirtyEntityRecords(),
				isSaving: core.__experimentalGetEntitiesBeingSaved().length > 0,
				isDraft:
					record?.status === 'draft' ||
					record?.status === 'auto-draft',
			};
		},
		[ doc ]
	);
	const { editEntityRecord, saveEditedEntityRecord } =
		useDispatch( coreStore );

	const count = dirty.length;
	const canPublish = ( count > 0 || isDraft ) && ! isSaving;

	const publish = async () => {
		setMessage( '' );
		try {
			if ( isDraft ) {
				editEntityRecord( 'postType', doc.postType, doc.id, {
					status: 'publish',
				} );
			}
			// The look and site settings first, then templates, then posts,
			// so a page that's published last sees the rest saved.
			const records = [ ...dirty ];
			if ( isDraft && ! records.some( ( r ) => r.key === doc.id ) ) {
				records.push( {
					kind: 'postType',
					name: doc.postType,
					key: doc.id,
				} );
			}
			const order = ( r ) => {
				if ( r.kind === 'root' ) {
					return 0;
				}
				return r.name.startsWith( 'wp_' ) ? 1 : 2;
			};
			records.sort( ( a, b ) => order( a ) - order( b ) );
			for ( const record of records ) {
				await saveEditedEntityRecord(
					record.kind,
					record.name,
					record.key,
					{
						throwOnError: true,
					}
				);
			}
			setMessage( __( 'Published', 'turner' ) );
			setTimeout( () => setMessage( '' ), 2500 );
		} catch ( error ) {
			setMessage(
				error?.message ||
					__( 'Something went wrong. Try again.', 'turner' )
			);
		}
	};

	let label = _x(
		'Publish',
		'button: save and publish every change',
		'turner'
	);
	if ( isSaving ) {
		label = __( 'Publishing…', 'turner' );
	} else if ( count > 0 ) {
		label = sprintf(
			/* translators: %d: number of things changed. */
			_n(
				'Publish (%d change)',
				'Publish (%d changes)',
				count,
				'turner'
			),
			count
		);
	}

	return (
		<div className="turner-publish">
			{ message && (
				<span className="turner-publish__message" role="status">
					{ message }
				</span>
			) }
			<Button
				variant="primary"
				onClick={ publish }
				disabled={ ! canPublish }
				accessibleWhenDisabled
				isBusy={ isSaving }
			>
				{ label }
			</Button>
		</div>
	);
}
