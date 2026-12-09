/** File upload button with progress indicator + authenticated in-page file preview. */
import React, { useEffect, useRef, useState } from "react";
import { Download, FileText, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { authFetch } from "../../api/client";
import { crmUpload } from "../api";
import { Modal, btnSecondary } from "./ui";
import { sanitizeHtml } from "../lib/sanitizeHtml";

export function FileUploadButton({
  path,
  fields = {},
  label = "Upload file",
  accept,
  onDone,
  onError,
}: {
  path: string;
  fields?: Record<string, string>;
  label?: string;
  accept?: string;
  onDone: (data: any) => void;
  onError?: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);

  const pick = () => input.current?.click();
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPct(0);
    try {
      const res = await crmUpload(path, file, fields, setPct);
      onDone(res.data);
    } catch (err: any) {
      onError?.(err?.message || "Upload failed");
    } finally {
      setPct(null);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept={accept} className="hidden" onChange={onFile} />
      <button type="button" className={btnSecondary} onClick={pick} disabled={pct !== null}>
        <Upload size={15} /> {pct !== null ? `Uploading ${pct}%` : label}
      </button>
      {pct !== null && (
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-sky-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
    </>
  );
}

/** Resolve a CRM file URL to a same-origin path for authFetch. */
function toAuthPath(url: string): string | null {
  try {
    if (url.startsWith("/")) return url;
    const u = new URL(url, window.location.origin);
    if (u.origin === window.location.origin) return `${u.pathname}${u.search}`;
    return null;
  } catch {
    return url.startsWith("/") ? url : null;
  }
}

function extOf(url: string, label: string): string {
  const fromUrl = (url.split("?")[0].split("#")[0].split(".").pop() || "").toLowerCase();
  if (fromUrl && fromUrl.length <= 5 && /^[a-z0-9]+$/i.test(fromUrl)) return fromUrl;
  const fromLabel = label.includes(".") ? (label.split(".").pop() || "").toLowerCase() : "";
  return fromLabel;
}

function mimeForExt(ext: string): string {
  switch (ext) {
    case "pdf": return "application/pdf";
    case "png": return "image/png";
    case "jpg":
    case "jpeg": return "image/jpeg";
    case "gif": return "image/gif";
    case "webp": return "image/webp";
    case "txt": return "text/plain";
    case "docx": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "doc": return "application/msword";
    default: return "application/octet-stream";
  }
}

function typedBlob(blob: Blob, ext: string): Blob {
  const want = mimeForExt(ext);
  const cur = (blob.type || "").toLowerCase();
  if (cur && cur !== "application/octet-stream" && cur !== "binary/octet-stream") return blob;
  return new Blob([blob], { type: want });
}

function sniffExtFromBytes(buf: ArrayBuffer): string | null {
  const bytes = new Uint8Array(buf.slice(0, 8));
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "pdf";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  // PK = a ZIP container: docx, xlsx and pptx all start with it. The real
  // type must come from the file EXTENSION — claiming "docx" here fed Excel
  // files into the Word renderer, which errored on every timesheet import.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return "zip";
  return null;
}

/** Render PDF pages to canvas via pdf.js (avoids Chrome broken blob PDF viewer). */
async function renderPdfToContainer(
  data: ArrayBuffer,
  container: HTMLDivElement,
  signal: { cancelled: boolean },
): Promise<void> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  if (signal.cancelled) return;

  container.replaceChildren();
  const maxPages = Math.min(pdf.numPages, 30);
  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    if (signal.cancelled) return;
    const page = await pdf.getPage(pageNum);
    const base = page.getViewport({ scale: 1 });
    // Drawn at twice the fitted size (23 Oct 2026): the pages are shown at the
    // container's width and the zoom buttons enlarge them up to 3× — a canvas
    // drawn at 1× went blurry the moment anyone zoomed into a notice-period proof.
    const fit = Math.min(1.4, Math.max(0.9, (container.clientWidth || 720) / base.width));
    const scale = Math.min(3, fit * 2);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.className = "mb-3 w-full rounded border border-subtle bg-surface-1 shadow-sm";
    canvas.style.height = "auto";
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport }).promise;
    if (signal.cancelled) return;
    container.appendChild(canvas);
  }
  if (pdf.numPages > maxPages) {
    const note = document.createElement("p");
    note.className = "pb-2 text-center text-xs text-muted";
    note.textContent = `Showing first ${maxPages} of ${pdf.numPages} pages — use Download for the full file.`;
    container.appendChild(note);
  }
}

/** Selectable text from a PDF via pdf.js getTextContent — the canvas render
 * cannot be copied from, and the verify wizard is exactly a copy-paste job. */
async function extractPdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  const parts: string[] = [];
  const maxPages = Math.min(pdf.numPages, 30);
  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    let line: string[] = [];
    const lines: string[] = [];
    for (const item of content.items as any[]) {
      if (typeof item?.str !== "string") continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      // New vertical position = new line; keeps phone/email/etc. separable.
      if (lastY != null && y != null && Math.abs(y - lastY) > 2) {
        if (line.length) lines.push(line.join(" ").trim());
        line = [];
      }
      if (item.str.trim()) line.push(item.str.trim());
      if (y != null) lastY = y;
    }
    if (line.length) lines.push(line.join(" ").trim());
    parts.push(lines.filter(Boolean).join("\n"));
  }
  return parts.join("\n\n— — —\n\n").trim();
}

/** The name a downloaded file gets (23 Oct 2026, user ask: "a downloaded resume
 * should be named after the candidate"). `base` is the candidate's name (or the
 * label); characters Windows refuses are dropped and the real extension added
 * unless the name already ends with it. PURE. */
export function downloadFileName(base: string, ext: string): string {
  const clean = (base || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "file";
  const e = (ext || "").replace(/^\./, "").toLowerCase();
  if (!e || e === "bin") return clean;
  return clean.toLowerCase().endsWith(`.${e}`) ? clean : `${clean}.${e}`;
}

/** Zoom steps for the PDF / image preview. */
export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

/** The next zoom step up (dir 1) or down (dir -1). PURE. */
export function nextZoom(current: number, dir: 1 | -1): number {
  if (dir > 0) return ZOOM_STEPS.find((z) => z > current + 1e-9) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
  return [...ZOOM_STEPS].reverse().find((z) => z < current - 1e-9) ?? ZOOM_STEPS[0];
}

/** The preview body WITHOUT the modal shell (28 Aug 2026): reused by the
 * bulk-upload verify wizard, which renders the resume beside an edit form. */
export function FilePreviewPane({
  url,
  title,
  downloadName,
  viewOnly,
}: {
  url: string;
  title: string;
  /** What Download saves the file as — the candidate's name for a resume. */
  downloadName?: string;
  /** Read only (9 Dec 2026, the referral policy): no Download, no "Text (copy)",
   * no right-click or text selection — the file is only drawn on screen. */
  viewOnly?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [kind, setKind] = useState<"pdf" | "image" | "html" | "text" | "other">("other");
  const [ready, setReady] = useState(false);
  const [pdfPainting, setPdfPainting] = useState(false);
  /* "Text (copy)" view: canvases can't be selected — the verify wizard needs
     copy-paste, so PDFs get a second, selectable text rendering on demand. */
  const [pdfView, setPdfView] = useState<"original" | "text">("original");
  const [pdfText, setPdfText] = useState<string | null>(null);
  const [pdfTextBusy, setPdfTextBusy] = useState(false);
  const [fileExt, setFileExt] = useState(() => extOf(url, title));
  const blobRef = useRef<Blob | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const pdfHostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const signal = { cancelled: false };

    (async () => {
      setLoading(true);
      setError("");
      setHtml(null);
      setText(null);
      setBlobUrl(null);
      setReady(false);
      setPdfPainting(false);
      setPdfView("original");
      setPdfText(null);
      setKind("other");
      setZoom(1);
      try {
        const path = toAuthPath(url);
        let blob: Blob;
        if (path) {
          const res = await authFetch(path);
          if (!res.ok) {
            let detail = `Failed to load file (${res.status})`;
            try {
              const body = await res.json();
              if (body?.detail) detail = String(body.detail);
            } catch { /* ignore */ }
            throw new Error(detail);
          }
          blob = await res.blob();
        } else {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`Failed to load file (${res.status})`);
          blob = await res.blob();
        }
        if (cancelled) return;

        const bytes = await blob.arrayBuffer();
        if (cancelled) return;
        const sniffed = sniffExtFromBytes(bytes);
        let ext = extOf(url, title);
        if (sniffed === "pdf" || ext === "pdf") ext = "pdf";
        else if (sniffed && sniffed !== "zip" && (!ext || ext === "bin")) ext = sniffed;
        else if (!ext && sniffed && sniffed !== "zip") ext = sniffed;

        const typed = typedBlob(new Blob([bytes]), ext || sniffed || "bin");
        blobRef.current = typed;
        setFileExt(ext || sniffed || "");
        setReady(true);

        if (ext === "pdf") {
          setKind("pdf");
          setPdfPainting(true);
          setLoading(false);
          // Allow React to paint the PDF host before rendering into it.
          await new Promise((r) => setTimeout(r, 0));
          const host = pdfHostRef.current;
          if (!host || cancelled) return;
          try {
            await renderPdfToContainer(bytes, host, signal);
          } catch (e: any) {
            if (!cancelled) setError(e?.message || "Could not render PDF preview");
          } finally {
            if (!cancelled) setPdfPainting(false);
          }
          return;
        }

        if (ext === "docx" || (sniffed === "zip" && !ext)) {
          const mammoth = await import("mammoth");
          const result = await mammoth.convertToHtml({ arrayBuffer: bytes });
          if (cancelled) return;
          // Candidate CVs arrive via the public apply form: never render mammoth
          // output unsanitised (a crafted .docx can carry a javascript: link).
          setHtml(sanitizeHtml(result.value) || "<p>(Empty document)</p>");
          setKind("html");
        } else if (["xlsx", "xlsm"].includes(ext)) {
          // Spreadsheets render via the SERVER (openpyxl → escaped HTML
          // tables, 27 Aug 2026) — no client-side parser needed. Falls back
          // to the download card if the preview endpoint can't help.
          const previewPath = toAuthPath(url);
          if (previewPath) {
            try {
              const sep = previewPath.includes("?") ? "&" : "?";
              const res = await authFetch(`${previewPath}${sep}preview=xlsx`);
              if (res.ok) {
                const body = await res.json();
                const tableHtml = String(body?.data?.html || "");
                if (tableHtml && !cancelled) {
                  setHtml(sanitizeHtml(tableHtml) || "<p>(Empty workbook)</p>");
                  setKind("html");
                  return;
                }
              }
            } catch { /* fall through to the download card */ }
          }
          if (!cancelled) setKind("other");
        } else if (ext === "txt" || typed.type.startsWith("text/")) {
          const t = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
          if (cancelled) return;
          setText(t);
          setKind("text");
        } else if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext) || typed.type.startsWith("image/")) {
          const objectUrl = URL.createObjectURL(typed);
          objectUrlRef.current = objectUrl;
          if (cancelled) {
            URL.revokeObjectURL(objectUrl);
            return;
          }
          setBlobUrl(objectUrl);
          setKind("image");
        } else {
          setKind("other");
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Could not open file");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      signal.cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [url, title]);

  const download = () => {
    const blob = blobRef.current;
    if (!blob) return;
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = downloadName
      ? downloadFileName(downloadName, fileExt)
      : title.includes(".") ? title : `${title || "file"}.${fileExt || "bin"}`;
    a.click();
    URL.revokeObjectURL(href);
  };

  const showTextView = async () => {
    setPdfView("text");
    if (pdfText != null || pdfTextBusy) return;
    const blob = blobRef.current;
    if (!blob) return;
    setPdfTextBusy(true);
    try {
      setPdfText((await extractPdfText(await blob.arrayBuffer())) || "(No selectable text in this PDF.)");
    } catch {
      setPdfText("Could not extract text from this PDF — use Download instead.");
    } finally {
      setPdfTextBusy(false);
    }
  };

  // Zoom (23 Oct 2026, user ask: "zoom in / out on the notice-period proof"):
  // PDFs (original view) and images.
  const zoomable = !loading && !error && ((kind === "pdf" && pdfView === "original") || (kind === "image" && !!blobUrl));
  const zoomBtn = "inline-flex h-7 w-7 items-center justify-center rounded-control text-secondary hover:bg-surface-1 hover:text-primary disabled:opacity-40";

  const toggleBtn = (on: boolean) =>
    `rounded-control px-2.5 py-1 text-xs font-semibold transition-colors duration-micro ${
      on ? "bg-surface-1 text-brand-600 shadow-sm dark:text-brand-300" : "text-muted hover:text-primary"}`;

  return (
      <div className={viewOnly ? "space-y-3 select-none" : "space-y-3"}
        onContextMenu={viewOnly ? (e) => e.preventDefault() : undefined}
        onDragStart={viewOnly ? (e) => e.preventDefault() : undefined}>
        <div className="flex items-center justify-end gap-2">
          {kind === "pdf" && !error && !viewOnly && (
            <div className="mr-auto inline-flex rounded-control bg-surface-2 p-0.5 ring-1 ring-inset ring-subtle">
              <button type="button" className={toggleBtn(pdfView === "original")} onClick={() => setPdfView("original")}>
                Original
              </button>
              <button type="button" className={toggleBtn(pdfView === "text")} onClick={() => void showTextView()}
                title="Selectable text — copy details straight from the resume">
                Text (copy)
              </button>
            </div>
          )}
          {zoomable && (
            <div className="inline-flex items-center rounded-control bg-surface-2 p-0.5 ring-1 ring-inset ring-subtle" role="group" aria-label="Zoom">
              <button type="button" className={zoomBtn} onClick={() => setZoom((z) => nextZoom(z, -1))}
                disabled={zoom <= ZOOM_STEPS[0]} aria-label="Zoom out" title="Zoom out"><ZoomOut size={14} aria-hidden /></button>
              <button type="button" className="min-w-[3.25rem] px-1 text-xs font-semibold tabular-nums text-secondary hover:text-primary"
                onClick={() => setZoom(1)} title="Back to fit">{Math.round(zoom * 100)}%</button>
              <button type="button" className={zoomBtn} onClick={() => setZoom((z) => nextZoom(z, 1))}
                disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]} aria-label="Zoom in" title="Zoom in"><ZoomIn size={14} aria-hidden /></button>
            </div>
          )}
          {!viewOnly && (
            <button type="button" className={btnSecondary} onClick={download} disabled={!ready || loading}>
              <Download size={14} /> Download
            </button>
          )}
        </div>
        {loading && <p className="py-10 text-center text-sm text-muted">Loading file…</p>}
        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        )}
        {kind === "pdf" && !error && pdfPainting && (
          <p className="text-center text-sm text-muted">{viewOnly ? "Opening the document…" : "Rendering resume…"}</p>
        )}
        <div
          className={
            kind === "pdf" && !error && pdfView === "original"
              ? "max-h-[65vh] min-h-[200px] overflow-auto rounded-lg bg-surface-2 p-2"
              : "hidden"
          }
        >
          {/* The host keeps the drawn pages; its width is the zoom (100% = fit). */}
          <div ref={pdfHostRef} style={{ width: `${zoom * 100}%` }} className="mx-auto" />
        </div>
        {kind === "pdf" && !error && pdfView === "text" && (
          pdfTextBusy || pdfText == null ? (
            <p className="py-8 text-center text-sm text-muted">Extracting text…</p>
          ) : (
            <pre className="max-h-[65vh] select-text overflow-auto whitespace-pre-wrap rounded-lg border border-subtle bg-surface-1 p-4 text-[13px] leading-relaxed text-primary">
              {pdfText}
            </pre>
          )
        )}
        {!loading && !error && kind === "html" && html && (
          <div
            className="prose prose-sm max-w-none dark:prose-invert rounded-lg border border-subtle bg-surface-1 p-4 text-primary [&_p]:my-2 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-subtle [&_td]:p-1.5 [&_th]:border [&_th]:border-subtle [&_th]:p-1.5"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
        {!loading && !error && kind === "text" && text != null && (
          <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg border border-subtle bg-surface-2 p-3 text-sm text-primary">
            {text}
          </pre>
        )}
        {!loading && !error && kind === "image" && blobUrl && (
          zoom === 1 ? (
            <img src={blobUrl} alt={title} className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain" />
          ) : (
            <div className="max-h-[65vh] overflow-auto rounded-lg bg-surface-2 p-2">
              <img src={blobUrl} alt={title} style={{ width: `${zoom * 100}%`, maxWidth: "none" }} className="mx-auto rounded-lg" />
            </div>
          )
        )}
        {!loading && !error && kind === "other" && (
          <p className="py-6 text-center text-sm text-muted">
            {viewOnly ? "This document cannot be shown here." : ["xlsx", "xls", "xlsm", "csv"].includes(fileExt)
              ? "Excel files don't preview in the browser — use Download and open it in Excel."
              : `Preview is not available for this file type${fileExt ? ` (.${fileExt})` : ""}. Use Download to open it locally.`}
          </p>
        )}
      </div>
  );
}

function FilePreviewModal({
  url,
  title,
  downloadName,
  onClose,
}: {
  url: string;
  title: string;
  downloadName?: string;
  onClose: () => void;
}) {
  return (
    <Modal title={downloadName ? `${title} — ${downloadName}` : title} onClose={onClose} medium>
      <FilePreviewPane url={url} title={title} downloadName={downloadName} />
    </Modal>
  );
}

/** Opens CRM files in an authenticated medium modal (same tab). External URLs open in a new tab.
 * `downloadName` (23 Oct 2026): what Download saves the file as — pass the
 * candidate's name for a resume ("Ravi Kumar.pdf", never "View CV.pdf"). */
export function FileLink({ url, label = "View file", downloadName }: {
  url?: string | null; label?: string; downloadName?: string | null;
}) {
  const [open, setOpen] = useState(false);
  if (!url) return <span className="text-xs text-muted">—</span>;

  const authPath = toAuthPath(url);
  const isCrmFile = !!authPath && authPath.includes("/api/crm-files/");

  if (!isCrmFile && !authPath) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-sm font-semibold text-sky-600 hover:underline dark:text-sky-400"
        onClick={(e) => e.stopPropagation()}
      >
        <FileText size={14} /> {label}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        className="inline-flex items-center gap-1 text-sm font-semibold text-sky-600 hover:underline dark:text-sky-400"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen(true);
        }}
      >
        <FileText size={14} /> {label}
      </button>
      {open && <FilePreviewModal url={authPath || url} title={label} downloadName={downloadName || undefined}
        onClose={() => setOpen(false)} />}
    </>
  );
}
