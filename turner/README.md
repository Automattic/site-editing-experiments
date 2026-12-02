# Turner: a very simple site editor

A WordPress plugin that tries one rule: **you edit the website itself, never an editor.** There are no modes, no sidebar, no block inserter, and nothing to learn the name of. It's a separate screen beside the site editor (**Simple editor** in wp-admin), for someone building a site for the first time.

Requires a block theme. Developed and tested on WordPress 7.1 with Twenty Twenty-Five.

![Hovering a section: an outline, Layout, Color, Move up, Move down and Remove, and Add section above and below](docs/screenshots/01-section.jpg)

## Try it

**[Open it in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/Automattic/site-editing-experiments/trunk/turner/blueprint.json)**: a throwaway WordPress with Turner active, a three-page sample site and the Simple editor open on the home page. Give it a minute to start, and use a desktop browser. Nothing is kept.

## What's on screen

- **The site, live, filling the screen.** The page is shown in its own template, so the header, footer and menu are there as visitors see them. Editor-only placeholders that never show on the site (an empty featured image) are hidden.
- **A thin bar at the top** with **Pages**, **Site**, **Style** and **Publish**, plus undo, redo and **Open the full editor**.
- **Click any text and type. Click a picture to replace it.** Only blocks that hold content (text, headings, pictures, buttons, the site title) can be clicked into; everything else is locked. Their toolbars are core's own, as in a section's content-only mode.
- **Hover a section** for what a section can do, and nothing else:
  - **Layout** opens a panel beside the section with the other ways it can be laid out, each drawn with the section's own words and pictures: image on the left or right, above or below, text over the image, stacked, centered, split in two, a card, more or fewer per row. Pick one and the section changes; the panel stays open to try others, and Undo goes back. These are Create not Learn's arrangements, worked out from the section's blocks, so they work with any theme's patterns. Sections with nothing to rearrange have no Layout button.
  - **Color** steps through the theme's palette for the section's background, with text in the theme's `base` or `contrast` colour so it stays readable when the colours change, then back to the theme's own. Colours that match the page behind are skipped, so every click shows a change.
  - **Move up**, **Move down** and **Remove**.
- **Add section**, above and below the section under the pointer, opens ready-made sections from the theme and WordPress by kind (Banners, Text, Call to action, Testimonials and so on) with previews. It never opens a block inserter. An empty page has one **Add a section** button.
- **The header and footer** are outlined on hover and labelled "Site header · Changes show on every page".

![Layout: the section's arrangements beside it, each drawn with its own pictures and words, with Stacked chosen](docs/screenshots/02-layout.jpg)

![Add a section: kinds of section on the left, previews on the right](docs/screenshots/03-add-section.jpg)

### Site

The **site name** and **logo**, which show on every page.

### Style

**Colors** and **Typography**, chosen separately from the theme's own options (its style variations: colour palettes, and font pairings). Picking colours keeps the fonts, and picking fonts keeps the colours; **Theme default** in each goes back to the theme's. The canvas restyles straight away; nothing changes on the site until Publish. There are no separate colour or font pickers.

![Style: colour palettes with their swatches, then font pairings, with Afternoon and Beiruti & Literata chosen and the canvas previewing them](docs/screenshots/04-style.jpg)

### Pages

Every page, in the order the menu shows them, with **Homepage** and **Draft · not in the menu yet** badges. Move pages up and down to reorder the menu (the menu on the canvas follows straight away, the site's when you publish), **Make this the homepage** from ⋮, and **Add page** by name (it opens straight away, as a draft until published). The order is each page's menu order, which the Page List menu block themes start with follows; a menu made of custom links won't follow it.

**Blog posts** are below: **Write a post** opens a plain writing view with a title and only the blocks writing needs (paragraphs, headings, pictures, galleries, lists, quotes, embeds), with no template around it.

![Pages: Home, Privacy Policy, About and Contact with move buttons, Add page, and Write a post](docs/screenshots/05-pages.jpg)

![The writing view: a title and a paragraph](docs/screenshots/06-writer.jpg)

### Publish

One button saves everything at once (the page, the header and footer, the colours and fonts, the site name, the page order) and publishes a draft that's open. It counts what's changed: "Publish (3 changes)". Leaving with unpublished changes asks first.

### Open the full editor

For anything else (templates, patterns, block settings, spacing, Global Styles), **Open the full editor** goes to WordPress's own editor for the same page. Progressive disclosure here is two editors, not more layers in one.

## It keeps working without the plugin

Everything Turner saves is core block markup and core settings: block attributes the block supports (`backgroundColor`, `textColor`), core blocks rearranged into another layout, reordered, inserted from core and theme patterns or removed, the site's own global styles, the site name and logo, and each page's menu order. There are no custom blocks, attributes, post meta or options. With the sample site edited and published, the home page's front-end markup was identical with Turner active and deactivated.

## How it's built

- One admin screen, full screen over wp-admin, with the block editor's settings from `get_block_editor_settings()`.
- The page's template (by the template hierarchy for pages) is parsed and shown with `BlockEditorProvider` and `BlockCanvas`, with the page as block context, so Post Content and the template parts edit their own records through core-data. The template itself isn't changed.
- Every block gets an explicit editing mode: content blocks `contentOnly`, the rest `disabled`. The Navigation, Query and Comments blocks, and everything in them, are always `disabled`.
- The section tools sit over the canvas iframe and change sections with `replaceInnerBlocks` and `updateBlockAttributes`.
- Moving pages edits each page's menu order, as one undo step. A Page List orders pages as loaded, not as edited, so the loaded pages are given the edited order too, as a string: it sorts the same, and core-data doesn't take it for the saved value and drop the edit (`src/page-order.js`).
- Undo is guarded (`src/undo.js`): blocks make some changes of their own as the canvas loads, marked not to be undone, which WordPress's undo history folds into a step of their own at the first real change. So until something is published, Undo goes back only while there are unsaved changes, where the editing began.
- Layouts are Create not Learn's arrangements, copied into `src/layouts/` (see its README for where from).
- Colours and fonts are previewed by `POST /turner/v1/preview-styles`, which returns the global stylesheet and font faces with them as the user's styles, without saving anything.

## Known gaps

- The menu follows page order only when it's a Page List; there's no hiding a page from the menu, and no removing a page.
- Color changes the section's background and text; blocks inside with colours of their own keep them.
- No mobile layout, and not checked with screen readers.
- Tested in headless Chrome only.

## Languages

Every string goes through WordPress's translation functions, with the `turner` text domain: `__()`, `_x()` with a context on short labels (Pages, Site, Style, Layout, Color, Publish), and `_n()` for counts. Source strings are in American English, as in WordPress; British spelling is the bundled `en_GB` translation, so a British English site shows Colour, Colours and Centred. The `en_GB` `.po` is edited by hand.

- `languages/turner.pot` is the template for translators: 87 strings from the app and the PHP, with translator comments on every placeholder.
- A translation is `languages/turner-{locale}.po`. `npm run i18n` regenerates the template, brings new strings into each `.po`, and compiles it to `turner-{locale}.mo` for PHP and `turner-{locale}-turner.json` for the app (loaded with `wp_set_script_translations()`). Translations installed in WordPress's own language folder are used too.
- Right-to-left languages get the mirrored stylesheet, the section tools at each section's left edge, and the panels opening from the right.
- Theme names (looks, colors, pattern kinds and titles) come from the theme, translated by it. The sample site's content is in English.

## Develop

```sh
npm install
npm run build   # or: npm start
npm run i18n    # after changing any string
```

`build/` is committed, so Playground can install the plugin straight from the repository.
