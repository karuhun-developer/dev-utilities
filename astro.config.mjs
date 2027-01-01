// @ts-check
import { createReadStream, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import alpinejs from "@astrojs/alpinejs";
import AstroPWA from "@vite-pwa/astro";
import sitemap from "@astrojs/sitemap";

import cloudflare from "@astrojs/cloudflare";

const OCR_ASSET_ROOT = new URL("./node_modules/", import.meta.url);
const OCR_ASSETS = {
  "worker.min.js": "tesseract.js/dist/worker.min.js",
  "core/tesseract-core-lstm.wasm.js": "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "core/tesseract-core-simd-lstm.wasm.js": "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "core/tesseract-core-relaxedsimd-lstm.wasm.js": "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "lang/eng.traineddata.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "lang/ind.traineddata.gz": "@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz",
};

/** Serve Tesseract worker, core, and language files locally in dev and copy them into the static build. */
function ocrAssets() {
  return {
    name: "karuhun-ocr-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/ocr/")) return next();
        const relative = decodeURIComponent(req.url.slice("/ocr/".length).split("?")[0]);
        const asset = OCR_ASSETS[relative];
        if (!asset) return next();
        const file = fileURLToPath(new URL(asset, OCR_ASSET_ROOT));
        res.setHeader("Content-Type", relative.endsWith(".gz") ? "application/gzip" : "text/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        createReadStream(file).on("error", next).pipe(res);
      });
    },
    generateBundle() {
      for (const [name, asset] of Object.entries(OCR_ASSETS)) {
        this.emitFile({
          type: "asset",
          fileName: `ocr/${name}`,
          source: readFileSync(fileURLToPath(new URL(asset, OCR_ASSET_ROOT))),
        });
      }
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: "https://utilities.karuhundeveloper.com",

  integrations: [
    sitemap(),
    alpinejs(),
    AstroPWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Karuhun DevUtils",
        short_name: "DevUtils",
        description: "Developer Utilities for Karuhun",
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "standalone",
        icons: [
          {
            src: "/logo.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/logo.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
      workbox: {
        navigateFallback: "/",
        globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
        globIgnores: ["**/audio-to-srt.worker-*.js", "**/ocr/**"],
      },
    }),
  ],

  vite: {
    plugins: [tailwindcss(), ocrAssets()],
    worker: {
      format: "es",
      rollupOptions: {
        external: ["onnxruntime-web/webgpu", "onnxruntime-common"],
        output: {
          // Keep the large WASM runtime on its CDN and share one Tensor implementation.
          paths: {
            "onnxruntime-web/webgpu": "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort.webgpu.min.mjs",
            "onnxruntime-common": "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort.webgpu.min.mjs",
          },
        },
      },
    },
    server: {
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "credentialless",
      },
    },
  },

  adapter: cloudflare(),
});
