/**
 * Layout: the other ways a section can be laid out, each drawn with the
 * section's own words and pictures, from Create not Learn's arrangements
 * (`./layouts`). Pick one and the section changes on the canvas; the panel
 * stays open to try others, and Undo goes back.
 *
 * The choices are held as they were when the panel opened: they're worked
 * out from the section's shape, so the one picked would otherwise offer a
 * different set, in another order, under the pointer.
 */
import { Button, Spinner } from '@wordpress/components';
import {
	BlockPreview,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { cloneBlock } from '@wordpress/blocks';
import { useState, useEffect, Fragment } from '@wordpress/element';
import { __, _x } from '@wordpress/i18n';
import { close } from '@wordpress/icons';

import { getSectionArrangements } from './layouts';

/**
 * Whether a section has other layouts.
 *
 * @param {Object} registry Data registry.
 * @param {string} clientId Section.
 * @return {boolean} Whether it has.
 */
export function hasLayouts( registry, clientId ) {
	const block = registry.select( blockEditorStore ).getBlock( clientId );
	return !! ( block && getSectionArrangements( block ) );
}

const Async = BlockPreview.Async || Fragment;

export default function LayoutPanel( {
	registry,
	postContentId,
	index,
	onClose,
	onChange,
} ) {
	const [ held ] = useState( () => {
		const block = registry
			.select( blockEditorStore )
			.getBlocks( postContentId )[ index ];
		return block ? getSectionArrangements( block ) : null;
	} );
	const [ current, setCurrent ] = useState( held?.current );

	useEffect( () => {
		if ( ! held ) {
			onClose();
		}
	}, [ held, onClose ] );

	const choose = ( option ) => {
		const be = registry.select( blockEditorStore );
		const blocks = [ ...be.getBlocks( postContentId ) ];
		if ( ! blocks[ index ] ) {
			onClose();
			return;
		}
		blocks[ index ] = cloneBlock( option.block );
		registry
			.dispatch( blockEditorStore )
			.replaceInnerBlocks( postContentId, blocks, false );
		setCurrent( option.name );
		onChange?.();
	};

	return (
		<aside
			className="turner-panel is-end turner-layouts"
			aria-label={ _x( 'Layout', 'panel title', 'turner' ) }
		>
			<div className="turner-panel__head">
				<h2>{ _x( 'Layout', 'panel title', 'turner' ) }</h2>
				<Button
					icon={ close }
					label={ __( 'Close', 'turner' ) }
					onClick={ onClose }
				/>
			</div>
			<p className="turner-panel__help">
				{ __(
					'The same words and pictures, arranged another way. Undo goes back.',
					'turner'
				) }
			</p>
			{ ! held && <Spinner /> }
			{ held && (
				<ul className="turner-layouts__grid">
					{ held.options.map( ( option ) => (
						<li key={ option.name }>
							<button
								type="button"
								className="turner-layouts__choice"
								aria-pressed={ option.name === current }
								onClick={ () =>
									option.name !== current && choose( option )
								}
							>
								<span
									className="turner-layouts__preview"
									aria-hidden
									inert=""
								>
									<Async>
										<BlockPreview
											blocks={ [ option.block ] }
											viewportWidth={ 1200 }
										/>
									</Async>
								</span>
								<span className="turner-layouts__name">
									{ option.label }
								</span>
							</button>
						</li>
					) ) }
				</ul>
			) }
		</aside>
	);
}
