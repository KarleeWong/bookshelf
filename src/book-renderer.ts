import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

export interface BookReview {
  summary: string;
  source: string;
  url: string;
}

interface BookArtwork {
  kind: "book" | "webtoon" | "anime" | "show" | "movie";
  title: string;
  author?: string;
  medium: string;
  format: "hardcover" | "paperback" | "manga" | "dvd" | "digital";
  accent: string;
  blurb: string;
  reviews?: BookReview[];
  coverUrl?: string;
  spineUrl?: string;
  backUrl?: string;
}

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement): void {
  const { width, height } = ctx.canvas;
  const scale = Math.max(width / image.width, height / image.height);
  const imageWidth = image.width * scale;
  const imageHeight = image.height * scale;
  ctx.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
}

function drawParagraph(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  width: number, height: number, size: number,
): void {
  let lines: string[] = [];
  let lineHeight = 0;
  for (; size >= 14; size -= 1) {
    ctx.font = `${size}px Georgia, serif`;
    lineHeight = size * 1.4;
    lines = [];
    for (const word of text.split(/\s+/)) {
      const line = lines.pop() || "";
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line, word);
      } else {
        lines.push(next);
      }
    }
    if (lines.length * lineHeight <= height) break;
  }
  const maxLines = Math.floor(height / lineHeight);
  if (lines.length > maxLines) {
    console.warn("Back-cover text exceeds the available space", text);
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1]}...`;
  }
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight, width));
}

function drawFallbackBack(ctx: CanvasRenderingContext2D, book: BookArtwork, cover?: HTMLImageElement): void {
  ctx.clearRect(0, 0, 512, 768);
  ctx.fillStyle = book.accent;
  ctx.fillRect(0, 0, 512, 768);
  if (cover) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    drawCover(ctx, cover);
    ctx.restore();
  }

  const isBook = book.kind === "book";
  if (!isBook) {
    ctx.fillStyle = "rgba(25, 27, 31, 0.55)";
    ctx.fillRect(0, 0, 512, 768);
  }
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = isBook ? "#f8f2e7" : "#f7f4e9";
  ctx.fillRect(38, 42, 436, 684);
  ctx.restore();

  if (!isBook) {
    ctx.fillStyle = "rgba(220, 207, 165, 0.72)";
    ctx.fillRect(188, 28, 136, 35);
    ctx.fillRect(188, 706, 136, 35);
  }
  ctx.fillStyle = "#5e5a55";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText(isBook ? "ABOUT THE BOOK" : book.medium.toUpperCase(), 68, 100, 376);
  ctx.fillStyle = "#242120";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(book.title, 68, 146, 376);
  ctx.fillStyle = book.accent;
  ctx.fillRect(68, 166, 100, 4);
  ctx.fillStyle = "#242120";
  drawParagraph(ctx, book.blurb, 68, 210, 376, isBook ? 190 : 410, isBook ? 25 : 28);

  if (isBook && book.reviews?.length) {
    ctx.fillStyle = "#5e5a55";
    ctx.font = "16px Arial, sans-serif";
    ctx.fillText("REVIEW SUMMARIES", 68, 428);
    for (const [index, review] of book.reviews.slice(0, 2).entries()) {
      const y = 462 + index * 105;
      ctx.fillStyle = "#242120";
      drawParagraph(ctx, review.summary, 68, y, 376, 57, 19);
      ctx.fillStyle = "#5e5a55";
      ctx.font = "italic 16px Georgia, serif";
      ctx.fillText(`- ${review.source} (paraphrased)`, 68, y + 71, 376);
    }
  }
  ctx.fillStyle = "#77716a";
  ctx.font = "14px Arial, sans-serif";
  ctx.fillText(isBook ? "SHELF EDITION" : "PERSONAL COLLECTION", 68, 690);
}

export class BookRenderer {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly geometry = new BoxGeometry(1, 1, 1);
  private readonly mesh = new Mesh<BoxGeometry, MeshStandardMaterial[]>(this.geometry, []);
  private generation = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.camera.position.z = 2000;
    this.camera.near = 1;
    this.camera.far = 5000;
    this.scene.add(this.mesh, new AmbientLight(0xffffff, 2));
    const light = new DirectionalLight(0xffffff, 2);
    light.position.set(-500, 800, 1000);
    this.scene.add(light);
  }

  setBook(book: BookArtwork): void {
    this.releaseMaterials();
    const generation = ++this.generation;
    const face = (
      text: string, color: string, url?: string, spine = false, generated = false,
    ): MeshStandardMaterial => {
      const canvas = document.createElement("canvas");
      canvas.width = spine ? 128 : 512;
      canvas.height = 768;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create media artwork canvas");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const drawText = (): void => {
        ctx.fillStyle = color === "#eceef2" ? "#17181c" : "#ffffff";
        ctx.font = "32px Georgia";
        if (spine) {
          ctx.save();
          ctx.translate(80, 32);
          ctx.rotate(Math.PI / 2);
          ctx.fillText(text, 0, 0, 700);
          ctx.restore();
        } else {
          let y = 72;
          let line = "";
          for (const word of text.split(/\s+/)) {
            const next = line ? `${line} ${word}` : word;
            if (ctx.measureText(next).width > 432 && line) {
              ctx.fillText(line, 40, y);
              y += 44;
              line = word;
            } else {
              line = next;
            }
          }
          ctx.fillText(line, 40, y);
        }
      };
      drawText();
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      if (url) {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => {
          if (generation !== this.generation) return;
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          if (spine && !generated) {
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          } else {
            drawCover(ctx, image);
          }
          if (generated) {
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            drawText();
          }
          texture.needsUpdate = true;
          this.render();
        };
        image.onerror = () => {
          if (generation === this.generation) console.warn(`Could not load media image: ${url}`);
        };
        image.src = url;
      }
      return new MeshStandardMaterial({ map: texture, roughness: 0.85 });
    };
    const back = (): MeshStandardMaterial => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 768;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create back artwork canvas");
      drawFallbackBack(ctx, book);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      const url = book.backUrl || (book.kind === "book" ? book.coverUrl : undefined);
      if (url) {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => {
          if (generation !== this.generation) return;
          if (book.backUrl) drawCover(ctx, image);
          else drawFallbackBack(ctx, book, image);
          texture.needsUpdate = true;
          this.render();
        };
        image.onerror = () => {
          if (generation === this.generation) console.warn(`Could not load media image: ${url}`);
        };
        image.src = url;
      }
      return new MeshStandardMaterial({ map: texture, roughness: 0.85 });
    };
    // BoxGeometry material order: right, left, top, bottom, front, back.
    this.mesh.material = [
      face("", book.format === "dvd" || book.format === "digital" ? "#252830" : "#f6f4ee"),
      face(book.title, book.accent, book.spineUrl || book.coverUrl, true, !book.spineUrl && !!book.coverUrl),
      face("", "#e5e7eb"),
      face("", "#e5e7eb"),
      face(`${book.title} - ${book.author || book.medium}`, book.accent, book.coverUrl),
      back(),
    ];
  }

  resize(width: number, height: number, depth: number): void {
    const viewportWidth = width * 2 + 64;
    const viewportHeight = height + 64;
    this.renderer.setSize(viewportWidth, viewportHeight);
    this.camera.left = -viewportWidth / 2;
    this.camera.right = viewportWidth / 2;
    this.camera.top = viewportHeight / 2;
    this.camera.bottom = -viewportHeight / 2;
    this.camera.updateProjectionMatrix();
    this.mesh.scale.set(width, height, depth);
    this.render();
  }

  rotate(x: number, y: number): void {
    this.mesh.rotation.set(x * Math.PI / 180, y * Math.PI / 180, 0);
    this.render();
  }

  private render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private releaseMaterials(): void {
    for (const material of this.mesh.material) {
      material.map?.dispose();
      material.dispose();
    }
    this.mesh.material = [];
  }

  dispose(): void {
    ++this.generation;
    this.releaseMaterials();
    this.geometry.dispose();
    this.renderer.dispose();
  }
}
