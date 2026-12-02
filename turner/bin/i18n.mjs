/**
 * Translations, without WP-CLI:
 *
 * 1. languages/turner.pot: every string in src/ (from @wordpress/babel-plugin-makepot)
 *    and in the PHP files.
 * 2. For each languages/turner-{locale}.po: updated with any new strings, then
 *    compiled to turner-{locale}.mo (PHP) and turner-{locale}-turner.json (the
 *    app's script, loaded by wp_set_script_translations()).
 *
 * Usage: npm run i18n
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import gettextParser from 'gettext-parser';

const require = createRequire( import.meta.url );

const root = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const languages = join( root, 'languages' );
const DOMAIN = 'turner';
const HEADERS = {
	'Project-Id-Version': 'Turner',
	'Report-Msgid-Bugs-To': 'https://github.com/Automattic/site-editing-experiments/issues',
	'MIME-Version': '1.0',
	'Content-Type': 'text/plain; charset=UTF-8',
	'Content-Transfer-Encoding': '8bit',
	'X-Domain': DOMAIN,
};

const key = ( context, msgid ) => `${ context || '' }\u0004${ msgid }`;
const entries = new Map();

function add( { msgctxt, msgid, msgid_plural, reference, comment } ) {
	const k = key( msgctxt, msgid );
	const entry = entries.get( k ) || {
		msgctxt,
		msgid,
		msgid_plural,
		msgstr: msgid_plural ? [ '', '' ] : [ '' ],
		comments: { reference: [], extracted: [] },
		js: false,
	};
	if ( reference ) {
		entry.comments.reference.push( reference );
	}
	if ( comment && ! entry.comments.extracted.includes( comment ) ) {
		entry.comments.extracted.push( comment );
	}
	entries.set( k, entry );
	return entry;
}

// JavaScript: run the source through Babel with the makepot plugin.
const out = mkdtempSync( join( tmpdir(), 'turner-pot-' ) );
const jsPot = join( out, 'js.pot' );
const configPath = join( out, 'babel.config.json' );
writeFileSync(
	configPath,
	JSON.stringify( {
		presets: [ require.resolve( '@wordpress/babel-preset-default' ) ],
		plugins: [ [ require.resolve( '@wordpress/babel-plugin-makepot' ), { output: jsPot } ] ],
	} )
);
execFileSync(
	join( root, 'node_modules/.bin/babel' ),
	[ 'src', '--out-dir', join( out, 'js' ), '--config-file', configPath ],
	{ cwd: root, stdio: 'pipe' }
);
const js = gettextParser.po.parse( readFileSync( jsPot ) );
for ( const [ context, group ] of Object.entries( js.translations ) ) {
	for ( const [ msgid, t ] of Object.entries( group ) ) {
		if ( ! msgid ) {
			continue;
		}
		for ( const reference of ( t.comments?.reference || '' ).split( /\s+/ ).filter( Boolean ) ) {
			add( { msgctxt: context || undefined, msgid, msgid_plural: t.msgid_plural, reference, comment: t.comments?.extracted && `translators: ${ t.comments.extracted.replace( /^translators:\s*/i, '' ) }` } ).js = true;
		}
	}
}
rmSync( out, { recursive: true, force: true } );

// PHP: the gettext functions WordPress has, with string literal arguments.
const phpFiles = [ 'turner.php', ...readdirSync( join( root, 'inc' ) ).map( ( f ) => `inc/${ f }` ) ].filter( ( f ) => f.endsWith( '.php' ) );
const str = `'((?:[^'\\\\]|\\\\.)*)'`;
const phpPatterns = [
	{ re: new RegExp( `\\b(?:__|_e|esc_html__|esc_html_e|esc_attr__|esc_attr_e)\\(\\s*${ str }\\s*,\\s*'${ DOMAIN }'`, 'g' ), map: ( m ) => ( { msgid: m[ 1 ] } ) },
	{ re: new RegExp( `\\b(?:_x|esc_html_x|esc_attr_x)\\(\\s*${ str }\\s*,\\s*${ str }\\s*,\\s*'${ DOMAIN }'`, 'g' ), map: ( m ) => ( { msgid: m[ 1 ], msgctxt: m[ 2 ] } ) },
	{ re: new RegExp( `\\b_n\\(\\s*${ str }\\s*,\\s*${ str }\\s*,[^,]+,\\s*'${ DOMAIN }'`, 'g' ), map: ( m ) => ( { msgid: m[ 1 ], msgid_plural: m[ 2 ] } ) },
];
const unescape = ( s ) => s.replace( /\\'/g, "'" ).replace( /\\\\/g, '\\' );
for ( const file of phpFiles ) {
	const source = readFileSync( join( root, file ), 'utf8' );
	for ( const { re, map } of phpPatterns ) {
		for ( const m of source.matchAll( re ) ) {
			const line = source.slice( 0, m.index ).split( '\n' ).length;
			const e = map( m );
			add( {
				msgid: unescape( e.msgid ),
				msgctxt: e.msgctxt && unescape( e.msgctxt ),
				msgid_plural: e.msgid_plural && unescape( e.msgid_plural ),
				reference: `${ file }:${ line }`,
			} );
		}
	}
}

// The plugin's header, as WordPress shows it in Plugins.
const header = readFileSync( join( root, 'turner.php' ), 'utf8' );
for ( const field of [ 'Plugin Name', 'Description' ] ) {
	const m = new RegExp( `\\* ${ field }:\\s*(.+)` ).exec( header );
	if ( m ) {
		add( { msgid: m[ 1 ].trim(), reference: 'turner.php', comment: `${ field } of the plugin` } );
	}
}

function toTranslations( list ) {
	const translations = { '': { '': { msgid: '', msgstr: [ '' ] } } };
	for ( const e of list ) {
		const ctx = e.msgctxt || '';
		translations[ ctx ] = translations[ ctx ] || {};
		translations[ ctx ][ e.msgid ] = {
			msgctxt: e.msgctxt,
			msgid: e.msgid,
			msgid_plural: e.msgid_plural,
			msgstr: e.msgstr,
			comments: {
				reference: [ ...new Set( e.comments.reference ) ].sort().join( '\n' ),
				extracted: e.comments.extracted.join( '\n' ) || undefined,
			},
		};
	}
	return translations;
}

const sortedEntries = [ ...entries.values() ].sort( ( a, b ) =>
	( a.comments.reference[ 0 ] || '' ).localeCompare( b.comments.reference[ 0 ] || '' ) || a.msgid.localeCompare( b.msgid )
);
writeFileSync(
	join( languages, `${ DOMAIN }.pot` ),
	gettextParser.po.compile( {
		charset: 'utf-8',
		headers: { ...HEADERS, 'Plural-Forms': 'nplurals=INTEGER; plural=EXPRESSION;' },
		translations: toTranslations( sortedEntries ),
	}, { sort: false } )
);
console.log( `turner.pot: ${ entries.size } strings` );

// Each translation: bring in new strings, then compile.
for ( const file of readdirSync( languages ).filter( ( f ) => f.endsWith( '.po' ) ) ) {
	const locale = file.slice( DOMAIN.length + 1, -3 );
	const po = gettextParser.po.parse( readFileSync( join( languages, file ) ) );
	const existing = ( ctx, id ) => po.translations[ ctx || '' ]?.[ id ]?.msgstr;
	const list = sortedEntries.map( ( e ) => ( { ...e, msgstr: existing( e.msgctxt, e.msgid ) || e.msgstr } ) );
	const headers = { ...HEADERS, ...po.headers, Language: locale };
	const data = { charset: 'utf-8', headers, translations: toTranslations( list ) };
	writeFileSync( join( languages, file ), gettextParser.po.compile( data, { sort: false } ) );
	writeFileSync( join( languages, `${ DOMAIN }-${ locale }.mo` ), gettextParser.mo.compile( data ) );

	// Jed JSON for the script, only its strings, only those translated.
	const localeData = {
		'': { domain: DOMAIN, lang: locale, 'plural-forms': headers[ 'Plural-Forms' ] || 'nplurals=2; plural=(n != 1);' },
	};
	let count = 0;
	for ( const e of list ) {
		if ( e.js && e.msgstr.some( Boolean ) ) {
			localeData[ e.msgctxt ? `${ e.msgctxt }\u0004${ e.msgid }` : e.msgid ] = e.msgstr;
			count++;
		}
	}
	writeFileSync(
		join( languages, `${ DOMAIN }-${ locale }-turner.json` ),
		JSON.stringify( { domain: DOMAIN, locale_data: { [ DOMAIN ]: localeData } } )
	);
	console.log( `${ file }: ${ list.filter( ( e ) => e.msgstr.some( Boolean ) ).length } translated, ${ count } for the app's script` );
}

if ( ! existsSync( join( languages, `${ DOMAIN }.pot` ) ) ) {
	process.exit( 1 );
}
console.log( `Written to ${ relative( process.cwd(), languages ) || '.' }` );
