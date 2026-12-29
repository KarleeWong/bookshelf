interface ShelfRow {
  id: string;
  label: string;
}

interface Book {
  id: string;
  row: string;
  kind: "book";
  format: "hardcover" | "manga";
  title: string;
  author: string;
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
  spineUrl?: string;
  backUrl?: string;
  blurb: string;
  quote?: string;
}

interface Catalog {
  rows: ShelfRow[];
  items: Book[];
}

let catalog: Catalog = { rows: [], items: [] };
let activeRow = "";
let selectedBook: Book | null = null;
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

const scrollEl = getRequiredElement("#shelfScroll");
const dockZone = getRequiredElement("#dockZone");
const inspector = getRequiredElement("#inspector");
const bookWrap = getRequiredElement("#bookWrap");
const book3d = getRequiredElement("#book3d");
const spread = getRequiredElement("#spread");
const shelfHeadingEl = getRequiredElement(".shelf-heading");
const shelfTitleEl = getRequiredElement("#shelfTitle");
const centerArea = getRequiredElement(".center-area");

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
  const rowItems = catalog.items.filter((item) => item.row === activeRow);
  for (const item of rowItems) {
    const btn = document.createElement("button");
    btn.className = `spine ${item.light ? "light" : ""}`;
    btn.type = "button";
    btn.textContent = item.title;
    btn.style.setProperty("--accent", item.accent);
    const width = item.dimensionsMm ? item.dimensionsMm.depth * shelfPixelsPerMm : item.w;
    const height = item.dimensionsMm ? item.dimensionsMm.height * shelfPixelsPerMm : item.h;
    btn.style.setProperty("--w", `${width}px`);
    btn.style.setProperty("--h", `${height}px`);
    applyFaceImage(btn, item.spineUrl);
    btn.onclick = (e) => {
      e.stopPropagation();
      pickUpBook(item);
    };
    scrollEl.appendChild(btn);
  }
}

function applyFaceImage(el: HTMLElement, url?: string, fallbackText?: string): void {
  el.dataset.imageUrl = url || "";
  el.classList.remove("has-photo");
  el.style.backgroundImage = "";
  if (url) {
    const img = new Image();
    img.onload = () => {
      if (el.dataset.imageUrl !== url) return;
      el.style.backgroundImage = `url("${url}")`;
      el.classList.add("has-photo");
    };
    img.onerror = () => {
      if (el.dataset.imageUrl !== url) return;
      console.warn(`Could not load book image: ${url}`);
      if (fallbackText !== undefined) el.textContent = fallbackText;
    };
    img.src = url;
  } else {
    if (fallbackText !== undefined) el.textContent = fallbackText;
  }
}

function resizeInspectedBook(): void {
  const book = selectedBook;
  if (!book) return;
  const depth = book.dimensionsMm
    ? book.dimensionsMm.depth * inspectorPixelsPerMm
    : book.depth || (book.format === "manga" ? 32 : 38);
  const height = book.dimensionsMm
    ? book.dimensionsMm.height * inspectorPixelsPerMm
    : book.format === "manga" ? 286 : 316;
  const width = book.dimensionsMm ? book.dimensionsMm.width * inspectorPixelsPerMm : 224;
  const scale = Math.min(
    inspectorScale,
    Math.max(1, centerArea.clientWidth - 64) / (width * 2),
    Math.max(1, centerArea.clientHeight - 64) / height,
  );
  inspector.style.setProperty("--book-w", `${width * scale}px`);
  inspector.style.setProperty("--book-d", `${depth * scale}px`);
  inspector.style.setProperty("--book-h", `${height * scale}px`);
}

new ResizeObserver(resizeInspectedBook).observe(centerArea);

function pickUpBook(book: Book): void {
  selectedBook = book;
  rotX = -4;
  rotY = 0;
  book3d.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
  const coverEl = getRequiredElement("#faceCover");
  const backEl = getRequiredElement("#faceBack");
  const spineEl = getRequiredElement("#faceSpine");
  getRequiredElement("#coverRow").textContent = catalog.rows.find((r) => r.id === book.row)?.label || "";
  getRequiredElement("#coverTitle").textContent = book.title;
  getRequiredElement("#coverAuthor").textContent = book.author;
  backEl.textContent = book.blurb;
  coverEl.style.setProperty("--accent", book.accent);
  spineEl.style.setProperty("--accent", book.accent);
  spineEl.textContent = book.title;
  getRequiredElement("#spreadTitle").textContent = book.title;
  getRequiredElement("#spreadAuthor").textContent = book.author;
  getRequiredElement("#spreadDesc").textContent = book.blurb;
  getRequiredElement("#spreadQuote").textContent = `“${book.quote || book.blurb}”`;

  applyFaceImage(coverEl, book.coverUrl);
  applyFaceImage(spineEl, book.spineUrl);
  applyFaceImage(backEl, book.backUrl, book.blurb);

  bookWrap.style.display = "block";
  spread.classList.remove("open");
  inspector.classList.add("open");
  dockZone.classList.add("shrunk");
  resizeInspectedBook();
  syncHeader();
}

function setSpreadOpen(open: boolean): void {
  bookWrap.style.display = open ? "none" : "block";
  spread.classList.toggle("open", open);
  syncHeader();
}

function returnToShelf(): void {
  selectedBook = null;
  inspector.classList.remove("open");
  spread.classList.remove("open");
  dockZone.classList.remove("shrunk");
  syncHeader();
}

scrollEl.addEventListener("pointermove", (e) => {
  if (selectedBook) return;
  for (const spine of scrollEl.querySelectorAll<HTMLButtonElement>(".spine")) {
    const rect = spine.getBoundingClientRect();
    const dist = Math.abs(e.clientX - (rect.left + rect.width / 2));
    const boost = Math.max(0, 1 - dist / 120);
    spine.style.setProperty("--mag", (1 + boost * 0.42).toFixed(3));
  }
});

scrollEl.addEventListener("pointerleave", () => {
  for (const spine of scrollEl.querySelectorAll<HTMLButtonElement>(".spine")) {
    spine.style.setProperty("--mag", "1");
  }
});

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
  book3d.classList.add("dragging");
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
  book3d.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
});

bookWrap.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  book3d.classList.remove("dragging");
  if (!moved) setSpreadOpen(true);
});

spread.addEventListener("click", () => setSpreadOpen(false));

dockZone.addEventListener("click", () => {
  if (selectedBook) returnToShelf();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && selectedBook) returnToShelf();
});

init();