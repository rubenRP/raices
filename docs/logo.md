# Logo

The Raíces logo is a gothic woodcut initial, printed in rubric red like the capitals that open a
chapter in old books.

## Origin and license

It is a modified version of the glyph "R" of **Gotische Initialen** (`GotIn`), a font by Dieter
Steffmann, copyright © 2000 Typographer Mediengestaltung. The font is distributed on CTAN in the
[`initials`](https://ctan.org/pkg/initials) package, whose README records the author's permission
to redistribute and modify it under the
[LaTeX Project Public License](https://www.latex-project.org/lppl/) (LPPL). The complete,
unmodified font is available there.

The files below are distributed under the LPPL, not under the AGPL that covers the rest of the
project. They are not supported or endorsed by the author of the font.

## Changes from the original glyph

- Split into letter and foliage, and coloured with the app's palette: rubric red `#9B2C1F`, paper
  `#F5F0E6` and light rubric `#E09485`.
- The white outline of the letter dropped, so that the red ground separates it from the foliage.
- The corners left by the digitization rounded.
- The frame redrawn.

The flower on the screens that have nothing in them yet comes from the same font: it is the one
inside the glyph "O", taken out of the letter, with its corners rounded. The seal that marks the
root person has the rosette inside the glyph "S", treated in the same way, on a red disc.

## Files

| File | Use | Drawing |
|---|---|---|
| `public/logo.svg`, `site/assets/logo.svg` | App, README and landing page | Letter, foliage and a fine frame |
| `public/favicon.svg`, `site/assets/favicon.svg` | Browser tab | Letter alone: the foliage blurs at 16 px |
| `public/apple-touch-icon.png`, `public/icon-192.png`, `public/icon-512.png` | Home screen | The initial in a paper frame, on red |
| `public/icon-maskable-512.png` | Android adaptive icon | The same, inside the safe zone |
| `public/flower.svg` | Empty screens (`AppEmpty`) | The flower alone |
| `public/seal.svg` | Root person: avatars, chart cards and profile | The rosette on a disc |
