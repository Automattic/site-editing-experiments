/**
 * The order of the pages, as moved in Pages, until it's published.
 *
 * A Page List menu (what block themes start with) orders pages by their
 * menu order, read from the pages as saved. An unsaved edit to a page's
 * menu order wouldn't show in it, and couldn't be fed to it as saved data
 * either: core-data drops an edit once the saved record matches it, so the
 * change would no longer be saved. So the new order is kept here instead:
 *
 * - The pages already loaded take the new order in place, so the menu on
 *   the canvas, and Pages, show it at once; page requests made later have
 *   their menu order replaced too (an api-fetch middleware).
 * - Publish saves the menu order of each page that moved.
 */
import apiFetch from '@wordpress/api-fetch';
import { createReduxStore, register, select, dispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';

const DEFAULT = { order: {}, saved: {} };

export const store = createReduxStore( 'turner/page-order', {
	reducer( state = DEFAULT, action ) {
		switch ( action.type ) {
			case 'SET_ORDER': {
				// The order the pages had before anything moved, kept from
				// the first move.
				const saved = { ...state.saved };
				for ( const [ id, order ] of Object.entries( action.saved ) ) {
					if ( ! ( id in saved ) ) {
						saved[ id ] = order;
					}
				}
				return { order: { ...state.order, ...action.order }, saved };
			}
			case 'CLEAR':
				return DEFAULT;
		}
		return state;
	},
	actions: {
		/**
		 * @param {Object} order New menu order by page ID.
		 * @param {Object} saved Menu order as it stands, by page ID.
		 * @return {Object} Action.
		 */
		setOrder: ( order, saved ) => ( { type: 'SET_ORDER', order, saved } ),
		clear: () => ( { type: 'CLEAR' } ),
	},
	selectors: {
		getOrder: ( state ) => state.order,
		/**
		 * Pages whose menu order is to change when published.
		 *
		 * @param {Object} state State.
		 * @return {Array} `[ id, menuOrder ]` pairs.
		 */
		getChanges: ( state ) =>
			Object.entries( state.order )
				.filter( ( [ id, order ] ) => state.saved[ id ] !== order )
				.map( ( [ id, order ] ) => [ Number( id ), order ] ),
	},
} );
register( store );

const isPagesRequest = ( options ) => {
	const path = options.path || options.url || '';
	const method = ( options.method || 'GET' ).toUpperCase();
	return method === 'GET' && /\/wp\/v2\/pages(\/\d+)?(\?|$)/.test( path );
};

function applyOrder( data ) {
	const order = select( store ).getOrder();
	if ( ! Object.keys( order ).length ) {
		return data;
	}
	const apply = ( page ) =>
		page && page.id in order && 'menu_order' in page
			? { ...page, menu_order: order[ page.id ] }
			: page;
	return Array.isArray( data ) ? data.map( apply ) : apply( data );
}

// Requests made in the editor see the order as moved. core-data asks for
// lists unparsed, to read their totals from the headers, so a response is
// rebuilt with the same headers.
apiFetch.use( ( options, next ) => {
	const result = next( options );
	if ( ! isPagesRequest( options ) ) {
		return result;
	}
	if ( options.parse !== false ) {
		return result.then( applyOrder );
	}
	return result.then( async ( response ) => {
		if (
			! response?.ok ||
			! Object.keys( select( store ).getOrder() ).length
		) {
			return response;
		}
		const data = await response.clone().json();
		return new window.Response( JSON.stringify( applyOrder( data ) ), {
			status: response.status,
			statusText: response.statusText,
			headers: response.headers,
		} );
	} );
} );

/**
 * Moves the pages into a new order, shown at once.
 *
 * @param {Array} pages Pages in their new order, each with `id` and
 *                      `menu_order` as it stands.
 */
export function movePages( pages ) {
	const order = {};
	const saved = {};
	pages.forEach( ( page, index ) => {
		order[ page.id ] = index;
		saved[ page.id ] = page.menu_order ?? 0;
	} );
	dispatch( store ).setOrder( order, saved );
	// The pages already loaded take the new order in place, so the menu
	// reorders straight away, without fetching and redrawing empty. Pages are
	// held per context: the editor's lists ask in both.
	const records = Object.entries( order ).map( ( [ id, menuOrder ] ) => ( {
		id: Number( id ),
		menu_order: menuOrder,
	} ) );
	const { receiveEntityRecords } = dispatch( coreStore );
	receiveEntityRecords( 'postType', 'page', records );
	receiveEntityRecords( 'postType', 'page', records, {
		context: 'edit',
		_fields: [ 'id', 'menu_order' ],
	} );
}

/**
 * Saves the menu order of each page that moved.
 */
export async function publishPageOrder() {
	const changes = select( store ).getChanges();
	for ( const [ id, menuOrder ] of changes ) {
		await apiFetch( {
			path: `/wp/v2/pages/${ id }`,
			method: 'POST',
			data: { menu_order: menuOrder },
		} );
	}
	dispatch( store ).clear();
}
