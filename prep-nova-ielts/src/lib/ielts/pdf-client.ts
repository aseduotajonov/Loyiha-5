import type { PDFPageProxy, PDFDocumentProxy } from "pdfjs-dist";
import { newId, type SourceBlock } from "./model";

// Serverless hosts cap one response at ~4.5 MB, so source PDFs are read in ranges.
const RANGE_CHUNK_BYTES = 1024 * 1024;

export async function openPdf(url: string) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/ielts-vendor/pdf.worker.min.mjs";
  const options = {
    stopAtErrors: true,
    cMapUrl: "/ielts-vendor/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/ielts-vendor/standard_fonts/",
    wasmUrl: "/ielts-vendor/wasm/",
  };

  const first = await fetchRange(url, 0, RANGE_CHUNK_BYTES);
  const total = parseContentRangeTotal(first.headers.get("content-range"));
  const initial = new Uint8Array(await first.arrayBuffer());

  if (first.status !== 206 || !total || total <= initial.length) {
    return pdfjs.getDocument({ ...options, data: initial }).promise;
  }

  const transport = new pdfjs.PDFDataRangeTransport(total, initial);
  transport.requestDataRange = (begin: number, end: number) => {
    void loadRange(url, begin, end).then(
      (chunk) => transport.onDataRange(begin, chunk),
      (error) => console.error("PDF range request failed", error),
    );
  };
  return pdfjs.getDocument({
    ...options,
    range: transport,
    rangeChunkSize: RANGE_CHUNK_BYTES,
  }).promise;
}

async function fetchRange(url: string, begin: number, end: number) {
  const response = await fetch(url, {
    headers: { Range: `bytes=${begin}-${end - 1}` },
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(`PDF could not be loaded (${response.status}).`);
  return response;
}

async function loadRange(url: string, begin: number, end: number) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetchRange(url, begin, end);
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw lastError;
}

function parseContentRangeTotal(value: string | null) {
  const match = value?.match(/\/(\d+)\s*$/);
  return match ? Number(match[1]) : null;
}
export function needsOcr(blocks: Pick<SourceBlock, "text">[]) {
  return (
    blocks.reduce((n, block) => n + block.text.replace(/\s/g, "").length, 0) <
    35
  );
}
export async function pageTextBlocks(
  page: PDFPageProxy,
  fileId: string,
): Promise<SourceBlock[]> {
  const content = await page.getTextContent();
  const viewport = page.getViewport({ scale: 1 });
  const { Util } = await import("pdfjs-dist");
  const fragments = content.items
    .flatMap((item) => {
      if (!("str" in item) || !item.str.trim()) return [];
      const transform = Util.transform(viewport.transform, item.transform);
      const height = Math.hypot(transform[2], transform[3]);
      return [
        {
          text: item.str,
          x: transform[4],
          y: transform[5] - height,
          width: item.width,
          height,
          font: content.styles[item.fontName]?.fontFamily ?? item.fontName,
        },
      ];
    })
    .sort((a, b) => (Math.abs(a.y - b.y) < 3 ? a.x - b.x : a.y - b.y));
  const rows: (typeof fragments)[] = [];
  for (const fragment of fragments) {
    const previous = rows.at(-1);
    if (previous && Math.abs(previous[0].y - fragment.y) < 3)
      previous.push(fragment);
    else rows.push([fragment]);
  }
  const splitRows = rows.map((row) => {
    const segments: (typeof row)[] = [[]];
    row.forEach((fragment, i) => {
      if (
        i &&
        fragment.x - (row[i - 1].x + row[i - 1].width) > viewport.width * 0.07
      )
        segments.push([]);
      segments.at(-1)!.push(fragment);
    });
    return segments;
  });
  const twoColumns =
    !fragments.some((f) => /complete.*table/i.test(f.text)) &&
    splitRows.filter(
      (segments) =>
        segments.length === 2 &&
        segments.every(
          (segment) => segment.map((f) => f.text).join(" ").length > 18,
        ) &&
        segments[1][0].x > viewport.width * 0.43,
    ).length >= 4;
  let orderedRows = rows;
  if (twoColumns) {
    const segments = splitRows.flat();
    const fullWidth = segments.filter(
      (row) =>
        row[0].x < viewport.width * 0.4 &&
        Math.max(...row.map((f) => f.x + f.width)) > viewport.width * 0.6,
    );
    orderedRows = [];
    let top = -Infinity;
    for (const barrier of [...fullWidth, null]) {
      const bottom = barrier?.[0].y ?? Infinity;
      const band = segments.filter(
        (row) =>
          !fullWidth.includes(row) && row[0].y >= top && row[0].y < bottom,
      );
      orderedRows.push(
        ...band
          .filter((row) => row[0].x < viewport.width * 0.43)
          .sort((a, b) => a[0].y - b[0].y),
        ...band
          .filter((row) => row[0].x >= viewport.width * 0.43)
          .sort((a, b) => a[0].y - b[0].y),
      );
      if (barrier) {
        orderedRows.push(barrier);
        top = bottom;
      }
    }
  }
  const blocks = orderedRows.map((row) => {
    const first = row[0];
    const right = Math.max(...row.map((f) => f.x + f.width));
    const bottom = Math.max(...row.map((f) => f.y + f.height));
    const leftMargin = first.x / viewport.width;
    const rightMargin = (viewport.width - right) / viewport.width;
    const alignment =
      Math.abs(leftMargin - rightMargin) < 0.04
        ? ("center" as const)
        : rightMargin < leftMargin * 0.45
          ? ("right" as const)
          : ("left" as const);
    return {
      id: newId(),
      kind: "text" as const,
      text: row
        .map(
          (f, i) =>
            `${i ? (f.x - (row[i - 1].x + row[i - 1].width) > 22 ? "\t" : " ") : ""}${f.text}`,
        )
        .join(""),
      fontSize: first.height,
      fontFamily: first.font,
      bold: /bold/i.test(first.font),
      italic: /italic|oblique/i.test(first.font),
      alignment,
      column: twoColumns ? (first.x >= viewport.width * 0.43 ? 2 : 1) : 0,
      source: {
        fileId,
        page: page.pageNumber,
        method: "text" as const,
        confidence: twoColumns ? ("medium" as const) : ("high" as const),
        box: {
          x: Math.min(99.9, Math.max(0, (first.x / viewport.width) * 100)),
          y: Math.min(99.9, Math.max(0, (first.y / viewport.height) * 100)),
          width: Math.min(
            100,
            Math.max(0.1, ((right - first.x) / viewport.width) * 100),
          ),
          height: Math.min(
            100,
            Math.max(0.1, ((bottom - first.y) / viewport.height) * 100),
          ),
        },
      },
    };
  });
  return blocks;
}
export async function renderPage(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  scale = 1.4,
) {
  const viewport = page.getViewport({
    scale: Math.min(
      scale,
      2600 /
        Math.max(
          page.getViewport({ scale: 1 }).width,
          page.getViewport({ scale: 1 }).height,
        ),
    ),
  });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, viewport }).promise;
}
export async function extractPdf(
  pdf: PDFDocumentProxy,
  fileId: string,
  onProgress: (page: number, total: number, ocr: boolean) => Promise<void>,
): Promise<SourceBlock[]> {
  const blocks: SourceBlock[] = [];
  let worker: import("tesseract.js").Worker | undefined;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      let extracted = await pageTextBlocks(page, fileId);
      const ocr = needsOcr(extracted);
      await onProgress(n, pdf.numPages, ocr);
      if (ocr) {
        const canvas = document.createElement("canvas");
        await renderPage(page, canvas, 2);
        if (!worker) {
          const { createWorker } = await import("tesseract.js");
          worker = await createWorker("eng", 1, {
            workerPath: "/ielts-vendor/tesseract-worker.min.js",
            corePath: "/ielts-vendor/tesseract-core",
            langPath: "/ielts-vendor",
            workerBlobURL: false,
          });
        }
        const result = await worker.recognize(
          canvas,
          {},
          { blocks: true, text: true },
        );
        extracted = (result.data.blocks ?? []).flatMap((b) =>
          b.paragraphs.flatMap((p) =>
            p.lines.map((line) => ({
              id: newId(),
              text: line.text.trim(),
              kind: "text" as const,
              source: {
                fileId,
                page: n,
                method: "ocr" as const,
                confidence:
                  line.confidence >= 90
                    ? ("medium" as const)
                    : ("low" as const),
                box: {
                  x: (line.bbox.x0 / canvas.width) * 100,
                  y: (line.bbox.y0 / canvas.height) * 100,
                  width: Math.max(
                    0.1,
                    ((line.bbox.x1 - line.bbox.x0) / canvas.width) * 100,
                  ),
                  height: Math.max(
                    0.1,
                    ((line.bbox.y1 - line.bbox.y0) / canvas.height) * 100,
                  ),
                },
              },
            })),
          ),
        );
        if (!extracted.length)
          extracted = [
            {
              id: newId(),
              text:
                result.data.text ||
                "[Page has no readable text. Inspect its image for missing content.]",
              kind: "text",
              source: {
                fileId,
                page: n,
                method: "ocr",
                confidence: "low",
                box: { x: 0, y: 0, width: 100, height: 100 },
              },
            },
          ];
        canvas.width = 0;
        canvas.height = 0;
      }
      blocks.push(...extracted);
      page.cleanup();
    }
  } finally {
    await worker?.terminate();
  }
  return blocks;
}
