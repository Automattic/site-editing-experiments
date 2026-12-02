# Layouts

The other ways a section can be laid out without losing any of its words or pictures, copied from [Create not Learn](https://github.com/Automattic/create-not-learn-editor)'s `src/layouts/variants/` at commit `22f42f4` (1 December 2026), with the text domain changed to `turner`. Nothing else is changed, so updates can be copied across the same way.

`getSectionArrangements( block )` returns `{ current, options }`, each option `{ name, label, block }`: the section rearranged that way, ready to put in its place. Arrangements are worked out from the shape of the section's blocks, not the pattern it came from: families first (image and text, alternating rows, grids, galleries), then layouts made from any section's content (stacked, centered, split in two, a card, more or fewer columns). Pure functions, no React or stores. Everything they make is core blocks and attributes, so it keeps working without the plugin.

Create not Learn's tests for these live in its `src/layouts/test/`.
