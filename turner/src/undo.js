/**
 * Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (or Ctrl+Y), in the app and in the canvas.
 */
import { useEffect } from '@wordpress/element';
import { useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';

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
				} else {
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
