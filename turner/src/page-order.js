/**
 * Moving pages: the menu follows straight away, Undo and Redo cover it, and
 * Publish saves it.
 *
 * A move is an ordinary edit to each page's menu order, made as one undo
 * step, so it's in the editor's history and counts as a change like any
 * other.
 *
 * A Page List menu (what block themes start with) orders pages by their
 * menu order as loaded, not as edited, so it wouldn't show the move. So the
 * loaded pages are given the edited order as well. Given as a number equal
 * to the edit, core-data would take the edit as saved and drop it, so it's
 * given as a string: it sorts the same, and the edit stays. Once a page is
 * back where it was saved, it's given its saved number, which does let the
 * edit go, as nothing has changed.
 */
import { dispatch, select, subscribe } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';

// Each page moved, with its menu order as saved.
const saved = new Map();
// What each moved page was last given, so it isn't given it again.
const given = new Map();

const edited = ( id ) =>
	select( coreStore ).getEditedEntityRecord( 'postType', 'page', id )
		?.menu_order;
const loaded = ( id ) =>
	select( coreStore ).getRawEntityRecord( 'postType', 'page', id );

/**
 * Moves the pages into a new order, as one undo step.
 *
 * @param {Array} pages Pages in their new order, each with an `id`.
 */
export function movePages( pages ) {
	const changes = pages
		.map( ( page, index ) => [ page.id, index ] )
		.filter( ( [ id, index ] ) => Number( edited( id ) ?? 0 ) !== index );
	if ( ! changes.length ) {
		return;
	}
	const { editEntityRecord } = dispatch( coreStore );
	changes.forEach( ( [ id, index ], n ) => {
		if ( ! saved.has( id ) ) {
			saved.set( id, Number( loaded( id )?.menu_order ?? 0 ) );
		}
		// The first opens a step in Undo. The rest are held, and join the
		// latest step, this one, at the next change or undo.
		editEntityRecord(
			'postType',
			'page',
			id,
			{ menu_order: index },
			{ isCached: n > 0 }
		);
	} );
}

/**
 * After Publish: the order published is the saved one now.
 */
export function pagesPublished() {
	for ( const id of saved.keys() ) {
		saved.set( id, Number( edited( id ) ?? saved.get( id ) ) );
		given.delete( id );
	}
}

let syncing = false;

/**
 * Gives the loaded pages their edited order, whenever it changes: moved,
 * undone, redone, published or loaded again.
 */
function sync() {
	if ( syncing || ! saved.size ) {
		return;
	}
	const records = [];
	for ( const [ id, savedOrder ] of saved ) {
		const record = loaded( id );
		if ( ! record ) {
			continue;
		}
		const order = Number( edited( id ) ?? savedOrder );
		const value = order === savedOrder ? savedOrder : String( order );
		if ( given.get( id ) === value && record.menu_order === value ) {
			continue;
		}
		given.set( id, value );
		records.push( { id, menu_order: value } );
	}
	if ( ! records.length ) {
		return;
	}
	syncing = true;
	try {
		const { receiveEntityRecords } = dispatch( coreStore );
		// Pages are held per context; Page List asks in the editing one.
		receiveEntityRecords( 'postType', 'page', records );
		receiveEntityRecords( 'postType', 'page', records, {
			context: 'edit',
			_fields: [ 'id', 'menu_order' ],
		} );
	} finally {
		syncing = false;
	}
}

subscribe( sync, coreStore );
