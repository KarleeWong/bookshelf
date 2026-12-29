# Karlee's Reads

A static bookshelf app written in TypeScript, with book-only shelves and a
centered shelf title that fades behind the selected book.

## Development

1. Install Node.js and run `npm install`.
2. Run `npm run build` to compile `src/app.ts` to `dist/app.js`.
3. Serve this directory with a local HTTP server and open `index.html` through
   that server. Opening the file directly will not load the catalog.

Run `npm run watch` to recompile when TypeScript files change, or
`npm run typecheck` to check types without generating files.

Book and shelf data lives in `data/books.json`. The HTML, CSS, and JSON remain
static files; no framework or bundler is required. Run the build before deploying,
then publish `index.html`, `styles.css`, `data/`, and the generated `dist/` folder.

To rename a shelf, edit its `rows[].label` in `data/books.json`. Shelf headings
and book covers use that label automatically. Keep its `id` unchanged so books
with a matching `row` stay on that shelf.

Front covers are linked through each book's `coverUrl`, using
[Hachette](https://www.hachettebookgroup.com/) and
[Open Library](https://openlibrary.org/). Images require an internet connection;
if a cover fails to load, its title and author remain visible. Optional `backUrl`
images can replace the description on the back of a book. An optional `spineUrl`
is used on both the shelf and the 3D book. Keep all three panels visually matched;
missing spine/back images retain text fallbacks rather than imitating a jacket.

Fourth Wing's local images in `data/covers/` are cropped from one
[flat jacket scan](https://www.pinterest.com/pin/762937993148426452/).
The scan shows advance-reading-copy artwork, not necessarily the user's printing.
Its front, spine, and back are used together, including the spine on the shelf.
Other titles still use the image sources above and text spine/back fallbacks.

## Physical dimensions

For a verified edition, add its `isbn`, `dimensionsMm` (`height`, `width`, and
`depth`), and `dimensionsSource`. Measured books share a scale of 0.85 pixels/mm
on the shelf and 1.3 pixels/mm in the inspector. Shelf spine width uses physical
depth; the inspector uses all three dimensions. Hover magnification is temporary.
Books without measurements keep their approximate `w`, `h`, and `depth` values.
Selected books display at twice the inspector scale, shrinking proportionally
only when needed to fit the screen with room for both open pages. The open spread
keeps the closed book's height, with each page matching its width, so opening and
closing do not change the book's scale. Both views are centered between the top
of the viewport and the books on the docked shelf.

Fourth Wing matches ISBN 9781649374042, with a listed size of
9.35 inches high by 6.5 inches wide by 1.6 inches deep
([dimension source](https://www.betterworldbooks.com/product/detail/fourth-wing-9781649374042)).
Other books' physical editions have not yet been confirmed.
