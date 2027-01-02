import { cpSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [{
    name: "copy-book-catalog",
    closeBundle() {
      cpSync(
        fileURLToPath(new URL("./data", import.meta.url)),
        fileURLToPath(new URL("./dist/data", import.meta.url)),
        { recursive: true },
      );
    },
  }],
});
