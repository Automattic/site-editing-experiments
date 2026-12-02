/**
 * The canvas iframe's body, once its blocks are in it. The public
 * BlockCanvas doesn't pass a ref to it, so it's found in the DOM.
 */
import { useState, useEffect } from '@wordpress/element';

export function useCanvasBody( containerRef ) {
	const [ body, setBody ] = useState( null );
	useEffect( () => {
		let timer;
		const find = () => {
			const iframe = containerRef.current?.querySelector( 'iframe' );
			const doc = iframe?.contentDocument;
			const candidate = doc?.body;
			if ( candidate && doc.querySelector( '.is-root-container' ) ) {
				setBody( ( current ) =>
					current === candidate ? current : candidate
				);
			}
			timer = setTimeout( find, body ? 1000 : 150 );
		};
		find();
		return () => clearTimeout( timer );
	}, [ containerRef, body ] );
	return body;
}
