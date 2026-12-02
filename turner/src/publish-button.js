/**
 * Publish: saves every change at once (the page, the header and footer,
 * the colors and fonts, the site name, the order of the pages), and publishes a draft that's
 * open. There's no separate Save.
 */
import { Button } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { __, _n, sprintf, _x } from '@wordpress/i18n';

import { store as pageOrderStore, publishPageOrder } from './page-order';

export default function PublishButton( { doc } ) {
	const [ message, setMessage ] = useState( '' );
	const [ isPublishing, setIsPublishing ] = useState( false );
	const { dirty, isSaving, isDraft, moved } = useSelect(
		( select ) => {
			const core = select( coreStore );
			const record = doc.id
				? core.getEditedEntityRecord( 'postType', doc.postType, doc.id )
				: null;
			return {
				dirty: core.__experimentalGetDirtyEntityRecords(),
				moved: select( pageOrderStore ).getChanges().length,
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

	// Each page that moved in the menu counts as a change.
	const count = dirty.length + moved;
	const busy = isSaving || isPublishing;
	const canPublish = ( count > 0 || isDraft ) && ! busy;

	const publish = async () => {
		setMessage( '' );
		setIsPublishing( true );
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
			// The menu's new order last, once the pages it lists are saved.
			await publishPageOrder();
			setMessage( __( 'Published', 'turner' ) );
			setTimeout( () => setMessage( '' ), 2500 );
		} catch ( error ) {
			setMessage(
				error?.message ||
					__( 'Something went wrong. Try again.', 'turner' )
			);
		} finally {
			setIsPublishing( false );
		}
	};

	let label = _x(
		'Publish',
		'button: save and publish every change',
		'turner'
	);
	if ( busy ) {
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
				isBusy={ busy }
			>
				{ label }
			</Button>
		</div>
	);
}
