/**
 * Undo and Redo, from the top bar and Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (or
 * Ctrl+Y), in the app and in the canvas.
 *
 * Blocks make some changes of their own as the canvas loads (a Navigation
 * block taking the site's menu, or rearranging the links written into it),
 * marked not to be undone. WordPress's undo history still keeps them: the
 * first real change folds them into an undo step of their own, so after
 * undoing everything, one more Undo would undo them, unseen, and leave the
 * header or footer unsaved. So until something is published, Undo goes back
 * only while there are unsaved changes, which is where the editing began.
 * After a publish it goes further, back past what was published.
 */
import { useEffect } from '@wordpress/element';
import { useDispatch, select } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';

let hasPublished = false;

/**
 * Called by Publish.
 */
export function undoPastPublish() {
	hasPublished = true;
}

/**
 * Whether Undo has something of the person's to undo.
 *
 * @param {Function} registrySelect `select`, from `useSelect` or the registry.
 * @return {boolean} Whether it has.
 */
export function canUndo( registrySelect = select ) {
	const core = registrySelect( coreStore );
	return (
		core.hasUndo() &&
		( hasPublished ||
			core.__experimentalGetDirtyEntityRecords().length > 0 )
	);
}

export function useUndoShortcuts( doc ) {
	const { undo, redo } = useDispatch( coreStore );
	useEffect( () => {
		if ( ! doc ) {
			return;
		}
		const onKeyDown = ( event ) => {
			const mod = event.metaKey || event.ctrlKey;
			if ( ! mod || event.altKey ) {
				return;
			}
			const key = event.key.toLowerCase();
			if ( key === 'z' ) {
				event.preventDefault();
				if ( event.shiftKey ) {
					redo();
				} else if ( canUndo() ) {
					undo();
				}
			} else if ( key === 'y' && event.ctrlKey ) {
				event.preventDefault();
				redo();
			}
		};
		doc.addEventListener( 'keydown', onKeyDown );
		return () => doc.removeEventListener( 'keydown', onKeyDown );
	}, [ doc, undo, redo ] );
}
