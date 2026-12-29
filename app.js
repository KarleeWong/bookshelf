let catalog = { rows: [], items: [] };
let activeRow = "";
let selectedBook = null;
let isOpenSpread = false;
let rotX = -4, rotY = 0;
let dragging = false, moved = false, startX = 0, startY = 0;
let rowSwitchLock = 0;

const scrollEl = document.getElementById("shelfScroll");
const dockZone = document.getElementById("dockZone");
const inspector = document.getElementById("inspector");
const bookWrap = document.getElementById("bookWrap");
const book3d = document.getElementById("book3d");
const spread = document.getElementById("spread");
const shelfHeadingEl = document.querySelector(".shelf-heading");
const shelfTitleEl = document.getElementById("shelfTitle");
const hintTextEl = document.getElementById("hintText");

async function init() {
  try {
    const res = await fetch("./data/books.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    catalog = await res.json();
  } catch (err) {
    scrollEl.innerHTML = `<div class="empty-quotes">Could not load data/books.json (${err.message}). Serve the folder over http://localhost.</div>`;
    return;
  }
  activeRow = catalog.rows[0]?.id || "";
  syncHeader();
  renderShelf();
}

function syncHeader() {
  if (selectedBook) {
    shelfTitleEl.textContent = selectedBook.title;
    shelfHeadingEl.classList.add("is-inspecting");
    hintTextEl.textContent = isOpenSpread
      ? "Tap the pages to close · Tap the shelf to return"
      : "Drag to rotate · Tap the book to open · Tap the shelf to return";
    return;
  }
  const row = catalog.rows.find((r) => r.id === activeRow);
  shelfTitleEl.textContent = row?.label || "Shelf";
  shelfHeadingEl.classList.remove("is-inspecting");
  hintTextEl.textContent = "Scroll to move shelves · Hover to magnify · Tap a book";
}

function renderShelf() {
  scrollEl.innerHTML = "";
  const rowItems = catalog.items.filter((item) => item.row === activeRow);
  for (const item of rowItems) {
    if (item.kind === "trinket") {
      const el = document.createElement("div");
      el.className = "trinket";
      el.textContent = item.glyph;
      el.title = item.label || "Shelf trinket";
      scrollEl.appendChild(el);
      continue;
    }
    const btn = document.createElement("button");
    btn.className = `spine ${item.light ? "light" : ""}`;
    btn.type = "button";
    btn.textContent = item.title;
    btn.style.setProperty("--accent", item.accent);
    btn.style.setProperty("--w", `${item.w}px`); btn.style.setProperty("--h", `${item.h}px`);
    btn.onclick = (e) => {
      e.stopPropagation();
      pickUpBook(item);
    };
    scrollEl.appendChild(btn);
  }
}

function applyFaceImage(el, url, fallbackText) {
  el.classList.remove("has-photo");
  if (url) {
    const img = new Image();
    img.onload = () => {
      el.style.backgroundImage = `url("${url}")`; el.classList.add("has-photo"); }; img.onerror = () => { el.style.backgroundImage = ""; if (fallbackText !== undefined) el.textContent = fallbackText; }; img.src = url; } else { el.style.backgroundImage = ""; if (fallbackText !== undefined) el.textContent = fallbackText; } }  function pickUpBook(book) { selectedBook = book; isOpenSpread = false; rotX = -4; rotY = 0;  const depth = book.depth \vert{}\vert{} (book.format === "manga" ? 32 : 38); const height = book.format === "manga" ? 286 : 316; book3d.style.setProperty("--book-d", `${depth}px`);
  book3d.style.setProperty("--book-h", `${height}px`); book3d.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;  const coverEl = document.getElementById("faceCover"); const backEl = document.getElementById("faceBack"); document.getElementById("coverRow").textContent = catalog.rows.find((r) => r.id === book.row)?.label \vert{}\vert{} ""; document.getElementById("coverTitle").textContent = book.title; document.getElementById("coverAuthor").textContent = book.author; backEl.textContent = book.blurb; coverEl.style.setProperty("--accent", book.accent); document.getElementById("faceSpine").style.setProperty("--accent", book.accent);  document.getElementById("spreadTitle").textContent = book.title; document.getElementById("spreadAuthor").textContent = book.author; document.getElementById("spreadDesc").textContent = book.blurb; document.getElementById("spreadQuote").textContent = `“${book.quote || book.blurb}”`;

  applyFaceImage(coverEl, book.coverUrl);
  applyFaceImage(backEl, book.backUrl, book.blurb);

  bookWrap.style.display = "block";
  spread.classList.remove("open");
  inspector.classList.add("open");
  dockZone.classList.add("shrunk");
  syncHeader();
}

function setSpreadOpen(open) {
  isOpenSpread = open;
  bookWrap.style.display = open ? "none" : "block";
  spread.classList.toggle("open", open);
  syncHeader();
}

function returnToShelf() {
  selectedBook = null;
  isOpenSpread = false;
  inspector.classList.remove("open");
  spread.classList.remove("open");
  dockZone.classList.remove("shrunk");
  syncHeader();
}

scrollEl.addEventListener("pointermove", (e) => {
  if (selectedBook) return;
  for (const spine of scrollEl.querySelectorAll(".spine")) {
    const rect = spine.getBoundingClientRect();
    const dist = Math.abs(e.clientX - (rect.left + rect.width / 2));
    const boost = Math.max(0, 1 - dist / 120);
    spine.style.setProperty("--mag", (1 + boost * 0.42).toFixed(3));
  }
});

scrollEl.addEventListener("pointerleave", () => {
  for (const spine of scrollEl.querySelectorAll(".spine")) {
    spine.style.setProperty("--mag", "1");
  }
});

function stepRow(delta) {
  if (selectedBook || !catalog.rows.length) return;
  const now = performance.now();
  if (now - rowSwitchLock < 650) return;
  rowSwitchLock = now;

  const idx = catalog.rows.findIndex((r) => r.id === activeRow);
  activeRow = catalog.rows[(idx + delta + catalog.rows.length) % catalog.rows.length].id;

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