/**
 * Add a section: ready-made sections from the theme and WordPress, by kind,
 * with previews. Never a block inserter.
 */
import { Modal, Button, Spinner } from '@wordpress/components';
import { BlockPreview } from '@wordpress/block-editor';
import { parse, cloneBlock } from '@wordpress/blocks';
import { useSelect } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const HIDDEN_CATEGORIES = [
	'header',
	'footer',
	'page',
	'template',
	'posts',
	'query',
];
const MAX_SHOWN = 12;

function isSection( pattern ) {
	if ( pattern.inserter === false ) {
		return false;
	}
	if ( pattern.blockTypes?.length || pattern.templateTypes?.length ) {
		return false;
	}
	if ( pattern.postTypes?.length && ! pattern.postTypes.includes( 'page' ) ) {
		return false;
	}
	const categories = pattern.categories || [];
	return (
		categories.length > 0 &&
		! categories.some( ( c ) => HIDDEN_CATEGORIES.includes( c ) )
	);
}

export default function AddSection( { onInsert, onClose } ) {
	const { patterns, categories } = useSelect( ( select ) => {
		const core = select( coreStore );
		return {
			patterns: core.getBlockPatterns(),
			categories: core.getBlockPatternCategories(),
		};
	}, [] );

	const groups = useMemo( () => {
		if ( ! patterns || ! categories ) {
			return null;
		}
		const sections = patterns.filter( isSection );
		return categories
			.map( ( category ) => ( {
				...category,
				patterns: sections.filter( ( p ) =>
					p.categories.includes( category.name )
				),
			} ) )
			.filter( ( group ) => group.patterns.length > 0 );
	}, [ patterns, categories ] );

	const [ chosen, setChosen ] = useState( null );
	const group = groups?.find( ( g ) => g.name === chosen ) || groups?.[ 0 ];

	return (
		<Modal
			title={ __( 'Add a section', 'turner' ) }
			onRequestClose={ onClose }
			size="fill"
			className="turner-add-section"
		>
			{ ! groups && <Spinner /> }
			{ groups && groups.length === 0 && (
				<p>
					{ __(
						'There are no ready-made sections to add.',
						'turner'
					) }
				</p>
			) }
			{ groups && group && (
				<div className="turner-add-section__layout">
					<nav
						className="turner-add-section__kinds"
						aria-label={ __( 'Kinds of section', 'turner' ) }
					>
						{ groups.map( ( g ) => (
							<Button
								key={ g.name }
								variant={
									g.name === group.name
										? 'primary'
										: 'tertiary'
								}
								onClick={ () => setChosen( g.name ) }
							>
								{ g.label }
							</Button>
						) ) }
					</nav>
					<ul className="turner-add-section__grid">
						{ group.patterns
							.slice( 0, MAX_SHOWN )
							.map( ( pattern ) => (
								<SectionChoice
									key={ pattern.name }
									pattern={ pattern }
									onChoose={ onInsert }
								/>
							) ) }
					</ul>
				</div>
			) }
		</Modal>
	);
}

function SectionChoice( { pattern, onChoose } ) {
	const blocks = useMemo(
		() => parse( pattern.content ),
		[ pattern.content ]
	);
	return (
		<li>
			<button
				type="button"
				className="turner-add-section__choice"
				onClick={ () =>
					onChoose( blocks.map( ( b ) => cloneBlock( b ) ) )
				}
			>
				<span className="turner-add-section__preview" aria-hidden>
					<BlockPreview blocks={ blocks } viewportWidth={ 1200 } />
				</span>
				<span className="turner-add-section__name">
					{ pattern.title }
				</span>
			</button>
		</li>
	);
}
