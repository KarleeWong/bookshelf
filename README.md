# Karlee's Media Consumption

A static bookshelf app built with Three.js, TypeScript, and Vite, with a
centered shelf title that fades behind the selected item. The catalog contains
books, Webtoons, anime, TV shows, and movies across Currently Consuming, Mind
Altering, Memorable, Fun, and Favorites.

Webtoons use slim digital-style placeholders; anime, shows, and movies use
DVD-style cases, including Lovely Runner. These are visual representations,
not claims of physical ownership or DVD availability. All 36 entries have
cover or poster artwork. Opening an item shows its media
type and any supplied creator; personal takeaways remain empty until added.
Opening a DVD-style item normally shows a disc in a case, sticky notes, and
a wallet-style image. The disc is a generic illustration unless title-specific
artwork is supplied; the wallet image uses the existing cover until a
character photo is supplied. A supplied case-interior image can replace this view.

## Development

1. Install Node.js 22.12+ (or 20.19+) and open a terminal in this directory.
2. Run `npm install`.
3. Run `npm run dev` and open the local URL printed in the terminal.

The development server reloads when source files change. Media data is fetched
fresh when you refresh the page. Opening `index.html` directly is not supported.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server with hot reload |
| `npm run typecheck` | Check TypeScript without generating files |
| `npm run build` | Type-check and generate the production site in `dist/` |
| `npm run watch` | Rebuild the production site when source files change |
| `npm run preview` | Serve the existing production build locally |

### Deployment

Run `npm run build`, then upload **the contents of `dist/`** to a static host.
Vite bundles the application and copies `data/` (including the cover images)
into the build. Relative asset paths support hosting in a subdirectory.
Run `npm run preview` to check the build before uploading it; preview is not
a production server. No hosting-specific deploy command is configured yet.

Media and shelf data lives in `data/books.json`. The HTML, CSS, and JSON remain
static source files. Edit the catalog and rebuild before deploying changes.
Each item has a `kind` (`book`, `webtoon`, `anime`, `show`, or `movie`), a display
`medium`, and a presentation `format` (`hardcover`, `paperback`, `manga`, `digital`, or `dvd`).
`author` and image URLs are optional. `coverSource` links to the artwork's source
from the details view. Optional `packagingSource` links to a physical-edition
cover gallery; it is a reference, not an image texture or a claim that the
packaging matches the displayed cover. Keep item IDs unique and each `row` matched
to an existing shelf ID.

`blurb` supplies the description for the details view and generated back.
Books may have `reviews` entries with an original paraphrased `summary`, `source`,
and `url`; the details view links to the sources.

For DVD-style items, optional `characterPhotoUrl` and `characterPhotoAlt` supply
a wallet-style character image and its description, and `discUrl` supplies a
disc image. Set `characterPhotoFit` to `contain` to show an entire image; the
default `cover` fills the photo frame by cropping. Use images you have permission
to display. Without a character image, the existing cover appears instead.
Missing or failed disc images use the generic
illustration.
Optional `caseInteriorUrl` and `caseInteriorAlt` replace the DVD's open-case view
with a complete interior image. If that image fails to load, a warning is logged
and the usual disc-and-notes view remains available.
The generic disc illustration is [CD-DVD, Compact disc](https://openclipart.org/detail/179327/cddvd-compact-disc)
by Keistutis, from Openclipart (public domain).

The shelf and open-page text remain HTML; the rotating closed item uses a
Three.js WebGL canvas with front, spine, and back textures. WebGL is required
to inspect media. Remote texture images also need to allow cross-origin access;
local images in `data/covers/` avoid that restriction.
Front and back images fill their panels edge-to-edge using a centered cover
crop rather than letterboxing; artwork at the edges may be cropped.

To rename a shelf, edit its `rows[].label` in `data/books.json`. Shelf headings
use that label automatically. Keep its `id` unchanged so items
with a matching `row` stay on that shelf.

Most front covers are linked through each item's `coverUrl` to files in `data/covers/`.
Flowers for Algernon uses the Open Library Covers API for ISBN 9780156030304;
its artwork requires an internet connection.
Known sources are recorded per item in `coverSource`: Hachette and Open Library for
books, WEBTOON/Naver and Tapas for webcomics, TVmaze for anime and television
posters, and Wikipedia for movie posters and Liar Game's first volume.
Local artwork avoids third-party hotlinking and WebGL cross-origin failures.
Artwork rights remain with their respective owners; source availability is not
a redistribution license. Review permissions before public deployment.

Book cover editions are representative unless explicitly verified. Screen
posters are not scans of physical DVD packaging. Fruits Basket uses the 2019
anime, Avatar uses the 2005 animated series, and Carrie uses Mike Flanagan's
2026 Prime Video series.
Endless Yearning uses its original Korean Naver artwork.

If a cover fails to load, its title and creator remain visible. Optional `backUrl`
images can replace the description on the back of an item. An optional `spineUrl`
is used on both the shelf and the 3D book. Without a spine image, a stylized
spine uses a lightly tinted crop of the front artwork; it is not a scan of the real
spine. Shelf titles appear above the item on hover or keyboard focus; if artwork fails to load,
the title remains visible on the spine. The 3D spine retains its title overlay.
When `backUrl` is missing or fails, books use a cover-inspired back with their
description and any review summaries. Other media use a paper-style description.
These generated backs are not scans of actual packaging.

Fourth Wing's local images in `data/covers/` are cropped from one
[flat jacket scan](https://www.pinterest.com/pin/762937993148426452/).
The scan shows advance-reading-copy artwork, not necessarily the user's printing.
Its front, spine, and back are used together, including the spine on the shelf.
Additional panels are cropped from photographs or supplied jacket artwork:

- **1984:** front, spine, and back of the 1949 UK green jacket, from
  [The Rare Book Room](https://therarebookroom.com/product/nineteen-eighty-four-1984/).
- **Things Fall Apart:** front and back of the Penguin paperback, from a
  [retailer listing](https://poshmark.com/listing/Things-Fall-Apart-by-Chinua-Achebe-Paperback-6b31fb3231f0f6eac3b26197).
  The spine comes from a user-supplied photo of a different Anchor Books edition.
- **Never Say Die:** spine and back from user-supplied photographs.
- **Flowers for Algernon:** spine from a user-supplied photograph of the
  similarly designed edition.
- **Liar Game:** volume II spine from a user-supplied photograph, paired with
  the displayed first-volume front cover.
- **Blue Lock:** front, spine, and back from a user-supplied DVD jacket image;
  its edition and publisher have not been independently verified.
- **Lovely Runner:** front, spine, and back from a user-supplied DVD jacket
  image; its edition and publisher have not been independently verified. The
  wallet photo is also user-supplied.
- **South Park:** front, spine, and back from a user-supplied season 16 jacket,
  and a disc from a user-supplied photograph; whether they match is unverified.
  The wallet photo is a user-supplied still image.
- **Loki:** a user-supplied season 1 jacket and season 2 disc image.
- **Everything Everywhere All at Once:** front, spine, and back from the
  user-provided German DVD jacket. The back is padded to retain its edge text;
  the wallet photo is also user-supplied.
- **Weathering With You:** front, spine, and back from a user-supplied jacket
  with an English description. The front and back are resized for the case
  textures to retain the full panels; the wallet photo is also user-supplied.
- **Inside Out 2:** front, spine, and back from a user-supplied custom jacket,
  credited on the image to Wil Bourke. The wallet photo is also user-supplied.
- **Coco:** front, spine, and back from a user-supplied jacket image. The
  front and back are resized for the case textures to retain the full panels.
- **Yu-Gi-Oh! GX:** a user-supplied season 4 jacket and a separate
  user-supplied *Tag Team Trial* disc photo. The wallet photo is also user-supplied.
- **KPop Demon Hunters:** user-supplied front and back artwork and a gold disc
  cropped from a case photo bearing the `halcyonrealms.com` credit. The back is
  resized to retain the full image on the case texture.
- **The 8 Show:** user-supplied poster images are used for the front and back,
  not scans of physical packaging. The wallet photo is also user-supplied.
- **Muse on Fame:** front cover and custom spine from user-supplied images.
- **Couple Breaker:** front and back artwork from user-supplied images.
- **The Promised Neverland:** volume 1 manga front, spine, and back from
  user-supplied images (ISBN 9781421597126).
- **Soul:** front, spine, and back from a user-supplied Italian DVD jacket, and
  disc from a user-supplied Blu-ray photograph; these are not a matching set.
- **Code Geass:** front, spine, and back from a user-supplied R2 jacket, and
  disc from a user-supplied season 2 photo. The missing top edge of the disc
  is a plain silver approximation, not verified original artwork.
- **To Kill a Mockingbird:** front, spine, and back from a user-supplied jacket
  image. The linked ArtStation project was supplied as a reference but could
  not be independently accessed to verify attribution.

Flowers for Algernon uses the front cover associated with the specified ISBN.
Its back is generated from that cover and catalog information.
The other covers are representative editions, not confirmations of the user's copies.
Photographed wear and retail stickers remain visible. Generated spines are
visual representations; Webtoons and streaming titles may have no physical spine.

## Physical dimensions

For a verified edition, add its `isbn`, `dimensionsMm` (`height`, `width`, and
`depth`), and `dimensionsSource`. Measured books share a scale of 0.85 pixels/mm
on the shelf and 1.3 pixels/mm in the inspector. Shelf spine width uses physical
depth; the inspector uses all three dimensions. Hovering or keyboard-focusing a
shelf item gives it space and lifts it slightly without resizing it.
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
