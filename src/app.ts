import { BookRenderer, type BookReview } from "./book-renderer";

interface ShelfRow {
  id: string;
  label: string;
}

interface MediaItem {
  id: string;
  row: string;
  kind: "book" | "webtoon" | "anime" | "show" | "movie";
  format: "hardcover" | "paperback" | "manga" | "dvd" | "digital";
  medium: string;
  title: string;
  author?: string;
  accent: string;
  light?: boolean;
  w: number;
  h: number;
  depth?: number;
  isbn?: string;
  dimensionsMm?: {
    height: number;
    width: number;
    depth: number;
  };
  dimensionsSource?: string;
  coverUrl?: string;
  coverSource?: string;
  packagingSource?: string;
  characterPhotoUrl?: string;
  characterPhotoAlt?: string;
  characterPhotoFit?: "contain" | "cover";
  discUrl?: string;
  caseInteriorUrl?: string;
  caseInteriorAlt?: string;
  spineUrl?: string;
  backUrl?: string;
  blurb: string;
  reviews?: BookReview[];
  quote?: string;
}

interface Catalog {
  rows: ShelfRow[];
  items: MediaItem[];
}

let catalog: Catalog = { rows: [], items: [] };
let activeRow = "";
let selectedBook: MediaItem | null = null;
let rotX = -4, rotY = 0;
let dragging = false, moved = false, startX = 0, startY = 0;
let rowSwitchLock = 0;
const shelfPixelsPerMm = 0.85;
const inspectorPixelsPerMm = 1.3;
const inspectorScale = 2;

function getRequiredElement(selector: string): HTMLElement {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing required HTML element: ${selector}`);
  }
  return element;
}

function getRequiredImage(selector: string): HTMLImageElement {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLImageElement)) {
    throw new Error(`Missing required image element: ${selector}`);
  }
  return element;
}

const scrollEl = getRequiredElement("#shelfScroll");
const dockZone = getRequiredElement("#dockZone");
const shelfTooltip = getRequiredElement("#shelfTooltip");
const inspector = getRequiredElement("#inspector");
const bookWrap = getRequiredElement("#bookWrap");
const book3d = getRequiredElement("#book3d");
const spread = getRequiredElement("#spread");
const dvdCase = getRequiredElement("#dvdCase");
const artworkSource = getRequiredElement("#artworkSource");
const packagingSource = getRequiredElement("#packagingSource");
const reviewSources = getRequiredElement("#reviewSources");
const dvdArtworkSource = getRequiredElement("#dvdArtworkSource");
const dvdPackagingSource = getRequiredElement("#dvdPackagingSource");
const dvdPhoto = getRequiredImage("#dvdPhoto");
const dvdDisc = getRequiredImage("#dvdDisc");
const dvdInterior = getRequiredImage("#dvdInterior");
const genericDiscUrl = "./data/covers/generic-dvd.png";
for (const link of [artworkSource, packagingSource, dvdArtworkSource, dvdPackagingSource]) {
  link.addEventListener("click", (event) => event.stopPropagation());
}
dvdPhoto.addEventListener("error", () => {
  console.warn(`Could not load DVD photo: ${dvdPhoto.src}`);
  dvdPhoto.hidden = true;
});
dvdDisc.addEventListener("error", () => {
  console.warn(`Could not load disc image: ${dvdDisc.src}`);
  if (dvdDisc.getAttribute("src") !== genericDiscUrl) {
    dvdDisc.classList.add("generic-disc");
    dvdDisc.alt = "Illustration of a generic DVD disc";
    dvdDisc.src = genericDiscUrl;
  }
});
dvdInterior.addEventListener("load", () => {
  if (selectedBook?.format !== "dvd" || selectedBook.caseInteriorUrl !== dvdInterior.getAttribute("src")) return;
  dvdInterior.hidden = false;
  dvdCase.classList.add("has-interior");
});
dvdInterior.addEventListener("error", () => {
  if (!selectedBook?.caseInteriorUrl || selectedBook.caseInteriorUrl !== dvdInterior.getAttribute("src")) return;
  console.warn(`Could not load DVD case interior: ${dvdInterior.src}`);
  dvdInterior.hidden = true;
  dvdCase.classList.remove("has-interior");
});
const shelfHeadingEl = getRequiredElement(".shelf-heading");
const shelfTitleEl = getRequiredElement("#shelfTitle");
const centerArea = getRequiredElement(".center-area");
let bookRenderer: BookRenderer | null = null;
let tooltipAnchor: HTMLButtonElement | null = null;
let tooltipFrame = 0;

function positionShelfTooltip(): void {
  if (!tooltipAnchor || dockZone.classList.contains("shrunk")) return;
  const dockRect = dockZone.getBoundingClientRect();
  const shelfRect = scrollEl.getBoundingClientRect();
  const bookRect = tooltipAnchor.getBoundingClientRect();
  const scale = dockRect.width / dockZone.offsetWidth;
  if (!scale) return;
  const visible = bookRect.right > shelfRect.left && bookRect.left < shelfRect.right;
  shelfTooltip.classList.toggle("is-visible", visible);
  if (!visible) return;

  const halfWidth = shelfTooltip.offsetWidth * scale / 2;
  const leftEdge = Math.max(0, dockRect.left);
  const rightEdge = Math.min(window.innerWidth, dockRect.right);
  const center = Math.max(leftEdge + halfWidth, Math.min(rightEdge - halfWidth, (bookRect.left + bookRect.right) / 2));
  shelfTooltip.style.left = `${(center - dockRect.left) / scale}px`;
  shelfTooltip.style.top = `${(bookRect.top - dockRect.top) / scale - 10}px`;
}

function trackShelfTooltip(): void {
  cancelAnimationFrame(tooltipFrame);
  const until = performance.now() + 250;
  const update = (): void => {
    positionShelfTooltip();
    if (performance.now() < until) tooltipFrame = requestAnimationFrame(update);
  };
  update();
}

scrollEl.addEventListener("scroll", positionShelfTooltip, { passive: true });
window.addEventListener("resize", positionShelfTooltip);

async function init(): Promise<void> {
  try {
    const res = await fetch("./data/books.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    catalog = await res.json();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    scrollEl.innerHTML = `<div class="empty-quotes">Could not load data/books.json (${message}). Serve the folder over http://localhost.</div>`;
    return;
  }
  activeRow = catalog.rows[0]?.id || "";
  syncHeader();
  renderShelf();
}

function syncHeader(): void {
  const row = catalog.rows.find((r) => r.id === activeRow);
  shelfTitleEl.textContent = row?.label || "Shelf";
  shelfHeadingEl.classList.toggle("is-inspecting", selectedBook !== null);
}

function renderShelf(): void {
  scrollEl.innerHTML = "";
  tooltipAnchor = null;
  shelfTooltip.classList.remove("is-visible");
  cancelAnimationFrame(tooltipFrame);
  let hoveredButton: HTMLButtonElement | null = null;
  let focusedButton: HTMLButtonElement | null = null;
  let preferHover = false;
  const updateTooltip = (): void => {
    const active = preferHover ? hoveredButton || focusedButton : focusedButton || hoveredButton;
    if (tooltipAnchor !== active) {
      tooltipAnchor = active;
      shelfTooltip.classList.remove("is-visible");
      if (active) {
        shelfTooltip.textContent = active.textContent || "";
        void shelfTooltip.offsetWidth;
      }
    }
    if (active) trackShelfTooltip();
    else cancelAnimationFrame(tooltipFrame);
  };
  const rowItems = catalog.items.filter((item) => item.row === activeRow);
  for (const item of rowItems) {
    const slot = document.createElement("div");
    slot.className = "spine-slot";
    const btn = document.createElement("button");
    btn.className = `spine ${item.light ? "light" : ""}`;
    btn.type = "button";
    btn.textContent = item.title;
    btn.dataset.format = item.format;
    btn.setAttribute("aria-label", `${item.title} (${item.medium})`);
    btn.style.setProperty("--accent", item.accent);
    const width = item.dimensionsMm ? item.dimensionsMm.depth * shelfPixelsPerMm : item.w;
    const height = item.dimensionsMm ? item.dimensionsMm.height * shelfPixelsPerMm : item.h;
    btn.style.setProperty("--w", `${width}px`);
    btn.style.setProperty("--h", `${height}px`);
    applySpineImage(btn, item.spineUrl || item.coverUrl, !item.spineUrl);
    slot.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      hoveredButton = btn;
      preferHover = true;
      updateTooltip();
    });
    slot.addEventListener("pointerleave", () => {
      hoveredButton = null;
      updateTooltip();
    });
    btn.addEventListener("focus", () => {
      if (!btn.matches(":focus-visible")) return;
      focusedButton = btn;
      preferHover = false;
      updateTooltip();
    });
    btn.addEventListener("blur", () => {
      focusedButton = null;
      updateTooltip();
    });
    btn.onclick = (e) => {
      e.stopPropagation();
      pickUpBook(item);
    };
    slot.onclick = (e) => {
      e.stopPropagation();
      pickUpBook(item);
    };
    slot.appendChild(btn);
    scrollEl.appendChild(slot);
  }
}

function applySpineImage(el: HTMLElement, url?: string, generated = false): void {
  el.dataset.imageUrl = url || "";
  el.classList.remove("has-photo", "has-generated-spine");
  el.style.backgroundImage = "";
  if (url) {
    const img = new Image();
    img.onload = () => {
      if (el.dataset.imageUrl !== url) return;
      el.style.backgroundImage = generated
        ? `linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.2)), url("${url}")`
        : `url("${url}")`;
      el.classList.add(generated ? "has-generated-spine" : "has-photo");
    };
    img.onerror = () => {
      if (el.dataset.imageUrl !== url) return;
      console.warn(`Could not load media image: ${url}`);
    };
    img.src = url;
  }
}

function resizeInspectedBook(): void {
  const book = selectedBook;
  if (!book) return;
  const depth = book.dimensionsMm
    ? book.dimensionsMm.depth * inspectorPixelsPerMm
    : book.depth || (book.format === "dvd" ? 20 : book.format === "digital" ? 12 : book.format === "manga" ? 32 : 38);
  const height = book.dimensionsMm
    ? book.dimensionsMm.height * inspectorPixelsPerMm
    : book.format === "dvd" ? 260 : book.format === "digital" ? 286 : book.format === "manga" ? 286 : 316;
  const width = book.dimensionsMm ? book.dimensionsMm.width * inspectorPixelsPerMm : 224;
  const scale = Math.min(
    inspectorScale,
    Math.max(1, centerArea.clientWidth - 64) / (width * 2),
    Math.max(1, centerArea.clientHeight - 64) / height,
  );
  inspector.style.setProperty("--book-w", `${width * scale}px`);
  inspector.style.setProperty("--book-d", `${depth * scale}px`);
  inspector.style.setProperty("--book-h", `${height * scale}px`);
  bookRenderer?.resize(width * scale, height * scale, depth * scale);
}

new ResizeObserver(resizeInspectedBook).observe(centerArea);

function pickUpBook(book: MediaItem): void {
  try {
    if (!(book3d instanceof HTMLCanvasElement)) throw new Error("Missing media canvas");
    bookRenderer ??= new BookRenderer(book3d);
    bookRenderer.setBook(book);
  } catch (error) {
    console.error("Could not initialize the 3D media item", error);
    window.alert("Could not display this media item. Please use a browser with WebGL enabled.");
    return;
  }
  selectedBook = book;
  rotX = -4;
  rotY = 0;
  book3d.setAttribute("aria-label", `${book.title}${book.author ? ` by ${book.author}` : ""} (${book.medium}). Drag to rotate; tap to open details.`);
  bookWrap.title = "Drag to rotate · Tap to open details";
  getRequiredElement("#spreadMedia").textContent = book.medium;
  bookRenderer?.rotate(rotX, rotY);
  getRequiredElement("#spreadTitle").textContent = book.title;
  getRequiredElement("#spreadAuthor").textContent = book.author || "";
  artworkSource.hidden = !book.coverSource;
  if (book.coverSource) artworkSource.setAttribute("href", book.coverSource);
  else artworkSource.removeAttribute("href");
  packagingSource.hidden = !book.packagingSource;
  if (book.packagingSource) packagingSource.setAttribute("href", book.packagingSource);
  else packagingSource.removeAttribute("href");
  getRequiredElement("#spreadDesc").textContent = book.blurb;
  reviewSources.replaceChildren();
  reviewSources.hidden = !book.reviews?.length;
  for (const review of book.reviews || []) {
    const link = document.createElement("a");
    link.href = review.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `Review source: ${review.source}`;
    link.addEventListener("click", (event) => event.stopPropagation());
    reviewSources.appendChild(link);
  }
  getRequiredElement("#spreadQuote").textContent = book.quote ? `“${book.quote}”` : "No takeaway added yet.";
  getRequiredElement("#dvdMedia").textContent = book.medium;
  getRequiredElement("#dvdTitle").textContent = book.title;
  getRequiredElement("#dvdDescription").textContent = book.blurb;
  getRequiredElement("#dvdQuote").textContent = book.quote ? `“${book.quote}”` : "No takeaway added yet.";
  getRequiredElement("#dvdPhotoCaption").textContent = book.characterPhotoUrl ? "Favorite character" : "Cover art";
  dvdPhoto.alt = book.characterPhotoUrl ? book.characterPhotoAlt || `Character photo for ${book.title}` : `Cover art for ${book.title}`;
  const photoUrl = book.format === "dvd" ? book.characterPhotoUrl || book.coverUrl : undefined;
  dvdPhoto.hidden = !photoUrl;
  dvdPhoto.classList.toggle("contain", !!book.characterPhotoUrl && book.characterPhotoFit === "contain");
  if (photoUrl) dvdPhoto.src = photoUrl;
  else dvdPhoto.removeAttribute("src");
  const discUrl = book.format === "dvd" ? book.discUrl : undefined;
  dvdDisc.classList.toggle("generic-disc", !discUrl);
  dvdDisc.alt = discUrl ? `Disc artwork for ${book.title}` : "Illustration of a generic DVD disc";
  dvdDisc.src = discUrl || genericDiscUrl;
  dvdCase.classList.remove("has-interior");
  dvdInterior.hidden = true;
  if (book.format === "dvd" && book.caseInteriorUrl) {
    dvdInterior.alt = book.caseInteriorAlt || `Open case for ${book.title}`;
    dvdInterior.src = book.caseInteriorUrl;
  } else {
    dvdInterior.removeAttribute("src");
    dvdInterior.alt = "";
  }
  dvdArtworkSource.hidden = !book.coverSource;
  if (book.coverSource) dvdArtworkSource.setAttribute("href", book.coverSource);
  else dvdArtworkSource.removeAttribute("href");
  dvdPackagingSource.hidden = !book.packagingSource;
  if (book.packagingSource) dvdPackagingSource.setAttribute("href", book.packagingSource);
  else dvdPackagingSource.removeAttribute("href");

  bookWrap.style.display = "block";
  spread.classList.remove("open");
  dvdCase.classList.remove("open");
  inspector.classList.add("open");
  dockZone.classList.add("shrunk");
  resizeInspectedBook();
  syncHeader();
}

function setSpreadOpen(open: boolean): void {
  bookWrap.style.display = open ? "none" : "block";
  const isDvd = selectedBook?.format === "dvd";
  spread.classList.toggle("open", open && !isDvd);
  dvdCase.classList.toggle("open", open && isDvd);
  syncHeader();
}

function returnToShelf(): void {
  selectedBook = null;
  inspector.classList.remove("open");
  spread.classList.remove("open");
  dvdCase.classList.remove("open");
  dockZone.classList.remove("shrunk");
  syncHeader();
}

function stepRow(delta: 1 | -1): void {
  if (selectedBook || !catalog.rows.length) return;
  const now = performance.now();
  if (now - rowSwitchLock < 650) return;
  rowSwitchLock = now;

  const idx = catalog.rows.findIndex((r) => r.id === activeRow);
  const nextRow = catalog.rows[(idx + delta + catalog.rows.length) % catalog.rows.length];
  if (!nextRow) throw new Error("Cannot switch to a missing shelf row");
  activeRow = nextRow.id;

  dockZone.classList.add("switching");
  syncHeader();
  renderShelf();
  scrollEl.scrollLeft = delta > 0 ? 0 : scrollEl.scrollWidth;
  setTimeout(() => dockZone.classList.remove("switching"), 140);
}

scrollEl.addEventListener("wheel", (e) => {
  if (selectedBook) return;
  const atLeft = scrollEl.scrollLeft <= 1;
  const atRight = scrollEl.scrollLeft + scrollEl.clientWidth >= scrollEl.scrollWidth - 1;
  const fits = scrollEl.scrollWidth <= scrollEl.clientWidth + 2;

  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    scrollEl.scrollLeft += e.deltaX;
    e.preventDefault();
    return;
  }
  if (fits || (e.deltaY > 0 && atRight) || (e.deltaY < 0 && atLeft)) {
    if (Math.abs(e.deltaY) > 20) {
      stepRow(e.deltaY > 0 ? 1 : -1);
      e.preventDefault();
    }
    return;
  }
  scrollEl.scrollLeft += e.deltaY;
  e.preventDefault();
}, { passive: false });

bookWrap.addEventListener("pointerdown", (e) => {
  dragging = true;
  moved = false;
  startX = e.clientX;
  startY = e.clientY;
  bookWrap.setPointerCapture(e.pointerId);
});

bookWrap.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  if (Math.hypot(dx, dy) > 6) moved = true;
  rotY += dx * 0.55;
  rotX = Math.max(-28, Math.min(28, rotX - dy * 0.35));
  startX = e.clientX;
  startY = e.clientY;
  bookRenderer?.rotate(rotX, rotY);
});

bookWrap.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  if (!moved) setSpreadOpen(true);
});

spread.addEventListener("click", () => setSpreadOpen(false));
dvdCase.addEventListener("click", () => setSpreadOpen(false));

bookWrap.addEventListener("pointercancel", () => {
  dragging = false;
  moved = false;
});

window.addEventListener("beforeunload", () => bookRenderer?.dispose());

dockZone.addEventListener("click", () => {
  if (selectedBook) returnToShelf();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && selectedBook) returnToShelf();
});

init();