"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { openPdf, renderPage } from "@/lib/ielts/pdf-client";
import type { Source, SourceBlock } from "@/lib/ielts/model";
export function SourceViewer({
  jobId,
  source,
  blocks = [],
  onSelectBlock,
  onCapture,
}: {
  jobId: string;
  source?: Source;
  blocks?: SourceBlock[];
  onSelectBlock?: (block: SourceBlock) => void;
  onCapture?: (file: File) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [cropping, setCropping] = useState(false);
  const [cropBox, setCropBox] = useState<Source["box"]>();
  const cropStart = useRef<{ x: number; y: number } | null>(null);
  const answerKey = source?.fileId.endsWith(":key") ?? false;
  useEffect(() => {
    let disposed = false;
    let loaded: PDFDocumentProxy | null = null;
    void openPdf(
      `/api/admin/import-ielts/${jobId}/source${answerKey ? "?key=1" : ""}`,
    )
      .then((doc) => {
        loaded = doc;
        if (disposed) void doc.loadingTask.destroy();
        else setPdf(doc);
      })
      .catch(() => setError("Unable to display the source PDF."));
    return () => {
      disposed = true;
      void loaded?.loadingTask.destroy();
    };
  }, [jobId, answerKey]);
  const currentPage = source?.page ?? page;
  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    const staging = document.createElement("canvas");
    void pdf
      .getPage(Math.min(currentPage, pdf.numPages))
      .then((p) => renderPage(p, staging, 1.5))
      .then(() => {
        if (!cancelled && canvas.current) {
          canvas.current.width = staging.width;
          canvas.current.height = staging.height;
          canvas.current.getContext("2d")?.drawImage(staging, 0, 0);
        }
      })
      .catch(() => {
        if (!cancelled) setError("This page could not be rendered.");
      });
    return () => {
      cancelled = true;
    };
  }, [pdf, currentPage]);
  return (
    <div className="sticky top-4 space-y-3 rounded-xl border bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={currentPage <= 1}
          onClick={() => setPage(currentPage - 1)}
        >
          Previous
        </Button>
        <label className="text-sm">
          Page{" "}
          <input
            aria-label="PDF page"
            className="w-14 border p-1"
            type="number"
            min="1"
            max={pdf?.numPages ?? 1}
            value={currentPage}
            onChange={(e) =>
              setPage(
                Math.max(
                  1,
                  Math.min(pdf?.numPages ?? 1, Number(e.target.value)),
                ),
              )
            }
          />{" "}
          / {pdf?.numPages ?? "…"}
        </label>
        <Button
          size="sm"
          variant="outline"
          disabled={currentPage >= (pdf?.numPages ?? 1)}
          onClick={() => setPage(currentPage + 1)}
        >
          Next
        </Button>
        <select
          aria-label="PDF zoom"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
        >
          {[0.75, 1, 1.25, 1.5, 2].map((n) => (
            <option key={n} value={n}>
              {n * 100}%
            </option>
          ))}
        </select>
      </div>
      {source && (
        <p className="text-xs text-muted-foreground">
          Selected source: page {source.page}, {source.method},{" "}
          {source.confidence} confidence. Clear selection to navigate pages.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {onCapture && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setCropping(!cropping);
            setCropBox(undefined);
          }}
        >
          {" "}
          {cropping ? "Cancel crop" : "Crop diagram region"}
        </Button>
      )}
      <div className="max-h-[75vh] overflow-auto bg-muted">
        <div
          className={`relative ${cropping ? "touch-none cursor-crosshair" : ""}`}
          style={{ width: `${zoom * 100}%` }}
          onPointerDown={(e) => {
            if (!cropping) return;
            const rect = e.currentTarget.getBoundingClientRect();
            cropStart.current = {
              x: ((e.clientX - rect.left) / rect.width) * 100,
              y: ((e.clientY - rect.top) / rect.height) * 100,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (
              !cropping ||
              !cropStart.current ||
              !e.currentTarget.hasPointerCapture(e.pointerId)
            )
              return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = Math.max(
              0,
              Math.min(100, ((e.clientX - rect.left) / rect.width) * 100),
            );
            const y = Math.max(
              0,
              Math.min(100, ((e.clientY - rect.top) / rect.height) * 100),
            );
            const start = cropStart.current;
            setCropBox({
              x: Math.min(x, start.x),
              y: Math.min(y, start.y),
              width: Math.max(0.1, Math.abs(x - start.x)),
              height: Math.max(0.1, Math.abs(y - start.y)),
            });
          }}
          onPointerUp={() => {
            cropStart.current = null;
          }}
        >
          <canvas
            ref={canvas}
            className="block h-auto w-full"
            aria-label={`Original PDF page ${currentPage}`}
          />
          {!cropping &&
            onSelectBlock &&
            blocks
              .filter(
                (block) =>
                  block.source.page === currentPage &&
                  block.source.fileId === `${jobId}${answerKey ? ":key" : ""}`,
              )
              .map((block) => (
                <button
                  key={block.id}
                  type="button"
                  title={block.text.slice(0, 160)}
                  aria-label={`Select PDF block: ${block.text.slice(0, 80)}`}
                  className="absolute z-10 border border-transparent hover:border-blue-600 hover:bg-blue-200/25 focus:border-blue-600 focus:bg-blue-200/25"
                  style={{
                    left: `${block.source.box.x}%`,
                    top: `${block.source.box.y}%`,
                    width: `${block.source.box.width}%`,
                    height: `${block.source.box.height}%`,
                  }}
                  onClick={() => onSelectBlock(block)}
                />
              ))}
          {cropping && cropBox && (
            <div
              className="pointer-events-none absolute border-2 border-blue-600 bg-blue-300/20"
              style={{
                left: `${cropBox.x}%`,
                top: `${cropBox.y}%`,
                width: `${cropBox.width}%`,
                height: `${cropBox.height}%`,
              }}
            />
          )}
          {source && source.page === currentPage && (
            <div
              className="pointer-events-none absolute border-2 border-orange-500 bg-yellow-300/25"
              style={{
                left: `${source.box.x}%`,
                top: `${source.box.y}%`,
                width: `${source.box.width}%`,
                height: `${source.box.height}%`,
              }}
            />
          )}
        </div>
      </div>
      {onCapture && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const original = canvas.current;
            if (!original) return;
            const crop = document.createElement("canvas");
            const box = cropBox ??
              source?.box ?? { x: 0, y: 0, width: 100, height: 100 };
            crop.width = (original.width * box.width) / 100;
            crop.height = (original.height * box.height) / 100;
            crop
              .getContext("2d")
              ?.drawImage(
                original,
                (original.width * box.x) / 100,
                (original.height * box.y) / 100,
                crop.width,
                crop.height,
                0,
                0,
                crop.width,
                crop.height,
              );
            crop.toBlob((blob) => {
              if (blob)
                onCapture(
                  new File([blob], "diagram.png", { type: "image/png" }),
                );
            });
          }}
        >
          Use selected region as diagram image
        </Button>
      )}
    </div>
  );
}
