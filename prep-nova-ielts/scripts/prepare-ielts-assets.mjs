import { cp, mkdir } from "node:fs/promises";
const destination = new URL("../public/ielts-vendor/", import.meta.url);
await mkdir(destination, { recursive: true });
for (const [source, target] of [
  ["pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
  ["pdfjs-dist/cmaps", "cmaps"],
  ["pdfjs-dist/standard_fonts", "standard_fonts"],
  ["pdfjs-dist/wasm", "wasm"],
  ["tesseract.js/dist/worker.min.js", "tesseract-worker.min.js"],
  ["tesseract.js-core", "tesseract-core"],
  [
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    "eng.traineddata.gz",
  ],
])
  await cp(
    new URL(`../node_modules/${source}`, import.meta.url),
    new URL(target, destination),
    { recursive: true },
  );
console.log("Prepared local PDF and English OCR workers.");
